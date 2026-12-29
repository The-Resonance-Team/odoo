# Social media behavior

## Odoo addon

Odoo 20's `social_media` addon only adds eight Char fields to `res.company`
(`social_twitter`, `social_facebook`, `social_github`, `social_linkedin`,
`social_youtube`, `social_instagram`, `social_tiktok`, `social_discord`)
and the corresponding form view. It declares no computes or constraints of its
own. The rewrite stores those columns in the `CompanySocialMedia` sidecar
(`packages/pkg-db/prisma/models/social_media/sidecars.prisma`); this package
holds the pure field lists, platform mapping, social-link helpers borrowed by
`mass_mailing`, the website social-media URL helpers and the sidecar mapping.

## Pure behavior

`packages/addon-social-media` implements the field lists and mappings, the
social link get/validate/update helpers and mailing snippet info from
`mass_mailing`, and the website social media URL helpers. It has one root
entry point, `packages/addon-social-media/index.ts`; `lib/` stays private.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases were
checked by a test in `packages/addon-social-media/tests/`.

| Odoo 20 method / helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.company` social fields | `social_media/models/res_company.py:8-15` | `SOCIAL_MEDIA_FIELDS`, `SOCIAL_MEDIA_PLATFORMS`, `PLATFORM_TO_FIELD`, `FIELD_TO_PLATFORM` | **Ported, verified** by `social-media.test.ts` (8 fields/platforms, round-trip mapping). Storage in `CompanySocialMedia` sidecar. |
| `mass_mailing` `_get_social_media_links` | `mass_mailing/models/res_company.py:8-17` | `getSocialMediaLinks(company)` | **Ported, verified** by unit test. Returns all eight fields. |
| `mass_mailing` `update_social_links` (key validation) | `mass_mailing/models/res_company.py:19-30` | `validateSocialLinkKeys(keys)`, `planSocialLinkUpdate`, `updateSocialLinks` | **Ported, verified** for valid and invalid keys. The `write` and view reload stay with the caller. |
| `mass_mailing` `get_mailing_snippet_info` (social part) | `mass_mailing/models/res_company.py:32-40` | `getMailingSnippetInfo(company, partner, hasLogo)` | **Ported, verified** for social links, website, email and addresses. Partner address resolution stays with the caller. |
| website `addHttpsIfNeeded` | `website/.../social_media_option_plugin.js` | `addHttpsIfNeeded(link)` | **Ported, verified**. |
| website `getAssociatedSocialMedia` | same | `getAssociatedSocialMedia(link)` | **Ported, verified** for recorded platforms and unknown URLs. |
| website `extractSocialMediaName` | `website/.../social_media_links.js` | `extractSocialMediaName(source)` | **Ported, verified**. |
| Sidecar mapping | `packages/pkg-db/prisma/models/social_media/sidecars.prisma` | `toPrismaSocialSidecar`, `fromPrismaSocialSidecar`, `ODOO_TO_PRISMA`, `PRISMA_TO_ODOO` | **Ported, verified** for round-trip. |

## Gaps

- Storage, ORM, views, controllers and assets are out of scope: the eight Char
  columns live in the `CompanySocialMedia` sidecar and are accessed through
  `pkg-db`; no model or controller is ported.
- `mass_mailing` `get_mailing_snippet_info` partner address resolution
  (`partner_id.contact_address`, `_display_address`) and logo presence stay
  with the caller; only the pure assembly is ported.
- `update_social_links` `UserError` is represented as a thrown `Error`
  with Odoo's message text; exception class differs.
- The website social media DOM helpers (`normalize`, `reorderSocialMediaLink`,
  `newLinkElement`, class stripping) that require a DOM are partly ported
  (`removeSocialMediaClasses` operates on a class-list-like object); the rest
  stay with the caller.
- No Odoo tests exist for the `social_media` addon itself; verification is
  by the ported unit tests only.
