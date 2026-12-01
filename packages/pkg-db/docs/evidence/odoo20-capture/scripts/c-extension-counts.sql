with f as (
 select f.id,f.model,f.name,f.ttype,f.required,f.company_dependent,
  (select d.module from ir_model_data d where d.model='ir.model.fields' and d.res_id=f.id order by d.id limit 1) fmod,
  (select d.module from ir_model_data d join ir_model m on m.id=d.res_id where d.model='ir.model' and m.model=f.model order by d.id limit 1) mmod
 from ir_model_fields f where f.state='base' and f.store and f.ttype not in ('one2many','many2many')
), c as (select * from f)
select 'stored_fields_total', count(*) from c
union all select 'extension_stored_fields (field module <> model module)', count(*) from c where fmod<>mmod
union all select 'extension_required', count(*) from c where fmod<>mmod and required
union all select 'stored_company_dependent_all', count(*) from c where company_dependent
union all select 'stored_company_dependent_m2o_all', count(*) from c where company_dependent and ttype='many2one'
union all select 'json_fields_stored', count(*) from c where ttype='json'
union all select 'properties_fields', count(*) from c where ttype in ('properties','properties_definition')
union all select 'models_total', count(*) from ir_model
union all select 'models_transient', count(*) from ir_model where transient
union all select 'models_with_null_module', count(*) from c where fmod is null or mmod is null;
