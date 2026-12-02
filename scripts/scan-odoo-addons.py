#!/usr/bin/env python3
"""Scan Odoo addon sources (read-only, stdlib only) and emit JSON per addon.

Usage:
  scan-odoo-addons.py --odoo-old PATH --addon uom [--addon base ...]
  scan-odoo-addons.py --odoo-old PATH --all          # every addon, dependency order
  scan-odoo-addons.py --odoo-old PATH --all --production   # the 632 production addons
  scan-odoo-addons.py --odoo-old PATH --order        # only print dependency order

Per addon: depends, models (defining classes and _inherit extensions), stored fields,
many2many relation tables, one2many (not stored), non-stored computed/related fields
(counted as skipped), selections (values and selection_add), required flag, and
constraints (_sql_constraints tuples and models.Constraint/UniqueIndex/Index attributes).
"""
import argparse
import ast
import json
import sys
from pathlib import Path

CONSTRAINT_KINDS = {"Constraint", "UniqueIndex", "Index"}


def addon_dir(root: Path, name: str):
    for base in (root / "addons", root / "odoo" / "addons"):
        if (base / name / "__manifest__.py").is_file():
            return base / name
    return None


def read_manifest(path: Path) -> dict:
    try:
        data = ast.literal_eval((path / "__manifest__.py").read_text(encoding="utf-8"))
    except (ValueError, SyntaxError):
        return {}
    return data if isinstance(data, dict) else {}


def all_addons(root: Path) -> dict:
    found = {}
    for base in (root / "addons", root / "odoo" / "addons"):
        if base.is_dir():
            for child in sorted(base.iterdir()):
                if (child / "__manifest__.py").is_file():
                    found.setdefault(child.name, child)
    return found


def dependency_order(root: Path, names=None) -> list:
    known = all_addons(root)
    wanted = set(known) if names is None else set(names)
    order, state = [], {}

    def visit(name):
        if state.get(name) == 2 or name not in known:
            return
        if state.get(name) == 1:
            return  # cycle guard
        state[name] = 1
        for dep in read_manifest(known[name]).get("depends", []):
            visit(dep)
        state[name] = 2
        order.append(name)

    for name in sorted(wanted):
        visit(name)
    return order


def literal(node, default=None):
    try:
        return ast.literal_eval(node)
    except (ValueError, SyntaxError, TypeError):
        return default


def str_or_list(node):
    value = literal(node)
    if isinstance(value, str):
        return [value]
    if isinstance(value, (list, tuple)) and all(isinstance(v, str) for v in value):
        return list(value)
    return None


def selection_values(node):
    value = literal(node)
    if isinstance(value, (list, tuple)):
        out = []
        for item in value:
            if isinstance(item, (list, tuple)) and item and isinstance(item[0], str):
                out.append(item[0])
        return out
    return None  # dynamic (callable or method name)


def field_call(value):
    """Return (type, call) when value is fields.<Type>(...)."""
    if (
        isinstance(value, ast.Call)
        and isinstance(value.func, ast.Attribute)
        and isinstance(value.func.value, ast.Name)
        and value.func.value.id == "fields"
    ):
        return value.func.attr, value
    return None, None


def describe_field(name, ftype, call, model):
    kwargs = {k.arg: k.value for k in call.keywords if k.arg}
    args = call.args
    store_node = kwargs.get("store")
    store_flag = literal(store_node) if store_node is not None else None
    computed = "compute" in kwargs
    related = "related" in kwargs
    info = {"name": name, "type": ftype, "line": call.lineno}
    if ftype == "One2many":
        info["comodel"] = literal(args[0]) if args else literal(kwargs.get("comodel_name"))
        info["inverse"] = literal(args[1]) if len(args) > 1 else literal(kwargs.get("inverse_name"))
        info["stored"] = False
        return info
    stored = True
    if (computed or related) and store_flag is not True:
        stored = False
    if store_flag is False:
        stored = False
    info["stored"] = stored
    if computed:
        info["compute"] = literal(kwargs["compute"], "<expr>")
    if related:
        info["related"] = literal(kwargs["related"], "<expr>")
    if ftype in ("Many2one", "Many2many", "Reference"):
        info["comodel"] = literal(args[0]) if args else literal(kwargs.get("comodel_name"))
    if ftype == "Many2many":
        rel = literal(args[1]) if len(args) > 1 else literal(kwargs.get("relation"))
        info["relation"] = rel  # None: Odoo derives the table name from both model tables
        info["column1"] = literal(args[2]) if len(args) > 2 else literal(kwargs.get("column1"))
        info["column2"] = literal(args[3]) if len(args) > 3 else literal(kwargs.get("column2"))
    if ftype == "Many2one":
        info["ondelete"] = literal(kwargs.get("ondelete"))
    if ftype == "Selection":
        sel = args[0] if args else kwargs.get("selection")
        if sel is not None:
            info["selection"] = selection_values(sel)
        add = kwargs.get("selection_add")
        if add is not None:
            info["selection_add"] = selection_values(add)
            info["extends_selection"] = True
        else:
            info["extends_selection"] = False
    info["required"] = literal(kwargs.get("required"), False) is True
    for flag in ("translate", "company_dependent", "index", "copy"):
        if flag in kwargs:
            info[flag] = literal(kwargs[flag], "<expr>")
    if "default" in kwargs:
        info["has_default"] = True
    return info


def constraint_from_attr(name, value):
    if isinstance(value, ast.Call):
        func = value.func
        kind = func.attr if isinstance(func, ast.Attribute) else getattr(func, "id", None)
        if kind in CONSTRAINT_KINDS:
            args = [literal(a, "<expr>") for a in value.args]
            return {"kind": kind, "name": name, "definition": args[0] if args else None,
                    "message": args[1] if len(args) > 1 else None}
    return None


def scan_class(cls: ast.ClassDef, path: str):
    attrs = {}
    fields_out, constraints = [], []
    for stmt in cls.body:
        if isinstance(stmt, ast.Assign) and len(stmt.targets) == 1 and isinstance(stmt.targets[0], ast.Name):
            attrs[stmt.targets[0].id] = stmt.value
        elif isinstance(stmt, ast.AnnAssign) and isinstance(stmt.target, ast.Name) and stmt.value is not None:
            attrs[stmt.target.id] = stmt.value
    name = literal(attrs["_name"]) if "_name" in attrs else None
    inherit = str_or_list(attrs["_inherit"]) if "_inherit" in attrs else []
    if not name and not inherit:
        return None
    sql = literal(attrs["_sql_constraints"], []) if "_sql_constraints" in attrs else []
    for item in sql or []:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            constraints.append({"kind": "sql_constraint", "name": item[0], "definition": item[1],
                                "message": item[2] if len(item) > 2 else None})
    model_name = name or (inherit[0] if inherit else None)
    for attr, value in attrs.items():
        if attr.startswith("__"):
            continue
        ftype, call = field_call(value)
        if ftype:
            fields_out.append(describe_field(attr, ftype, call, model_name))
            continue
        c = constraint_from_attr(attr, value)
        if c:
            constraints.append(c)
    return {
        "model": model_name,
        "defines": bool(name),
        "inherit": inherit or [],
        "file": path,
        "line": cls.lineno,
        "fields": fields_out,
        "constraints": constraints,
    }


def scan_addon(root: Path, name: str):
    directory = addon_dir(root, name)
    if directory is None:
        return {"addon": name, "error": "addon not found"}
    manifest = read_manifest(directory)
    classes = []
    for py in sorted((directory / "models").glob("*.py")) if (directory / "models").is_dir() else []:
        try:
            tree = ast.parse(py.read_text(encoding="utf-8"), filename=str(py))
        except SyntaxError as exc:
            classes.append({"file": str(py.relative_to(root)), "error": f"syntax error: {exc}"})
            continue
        rel = str(py.relative_to(root))
        for node in ast.walk(tree):
            if isinstance(node, ast.ClassDef):
                scanned = scan_class(node, rel)
                if scanned:
                    classes.append(scanned)
    models = []
    for c in classes:
        if "error" in c:
            models.append(c)
            continue
        stored = [f for f in c["fields"] if f["stored"] and f["type"] not in ("One2many", "Many2many")]
        m2m = [f for f in c["fields"] if f["type"] == "Many2many" and f["stored"]]
        o2m = [f for f in c["fields"] if f["type"] == "One2many"]
        skipped = [f["name"] for f in c["fields"] if not f["stored"] and f["type"] != "One2many"]
        models.append({
            "model": c["model"],
            "kind": "definition" if c["defines"] else "extension",
            "inherit": c["inherit"],
            "file": c["file"],
            "line": c["line"],
            "stored_fields": stored,
            "many2many_relation_tables": m2m,
            "one2many_fields": [f["name"] for f in o2m],
            "non_stored_fields": skipped,
            "constraints": c["constraints"],
        })
    return {
        "addon": name,
        "path": str(directory.relative_to(root)),
        "depends": manifest.get("depends", []),
        "models": models,
    }


# Not production candidates (packages/pkg-db/docs/community-schema-scope.md): 36 test-only
# addons, the translation-development tool and the manifest-non-installable iot_drivers.
NON_PRODUCTION = frozenset("""
l10n_account_edi_ubl_cii_tests l10n_test_pos_qr_payment test_assetsbundle
test_base test_base_automation test_crm_full test_data_module
test_data_module_install test_discuss_full test_event_full
test_html_field_history test_http test_import_export test_inherit
test_inherit_depends test_inherits_depends test_l10n test_lint test_mail
test_mail_full test_mail_sms test_main_flows test_mass_mailing test_populate
test_resource test_sale_product_configurators test_sale_purchase_edi_ubl
test_spreadsheet test_tests test_translation test_uninstall test_utm test_web
test_website test_website_modules test_website_slides_full
test_translation_mode iot_drivers
""".split())


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--odoo-old", required=True, type=Path)
    parser.add_argument("--addon", action="append", default=[])
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--production", action="store_true",
                        help="with --all/--order: skip the 38 non-production addons (632 remain)")
    parser.add_argument("--order", action="store_true", help="print dependency order and exit")
    args = parser.parse_args()
    root = args.odoo_old.resolve()
    if not root.is_dir():
        sys.exit(f"odoo-old path not found: {root}")
    if args.order:
        order = dependency_order(root)
        if args.production:
            order = [n for n in order if n not in NON_PRODUCTION]
        json.dump(order, sys.stdout, indent=2)
        print()
        return
    if args.all:
        names = dependency_order(root)
        if args.production:
            names = [n for n in names if n not in NON_PRODUCTION]
    elif args.addon:
        names = [n for n in dependency_order(root) if n in set(args.addon)]
        names += [n for n in args.addon if n not in names]
    else:
        parser.error("give --addon NAME, --all or --order")
    json.dump({"odoo_old": str(root), "addons": [scan_addon(root, n) for n in names]},
              sys.stdout, indent=2)
    print()


if __name__ == "__main__":
    main()
