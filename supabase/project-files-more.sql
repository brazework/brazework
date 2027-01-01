-- More of what people make (step 139): a page or app saved as HTML (what AI tools hand you), a voice note, a drawing as SVG,
-- and more kinds of code. Replaces the list from project-files.sql; the app keeps the same one (lib/project-file-types.ts,
-- tests/project-files.test.ts holds them equal). Pages are stored and sent as plain bytes, never as something a browser would run.
create or replace function public.project_file_ext_ok(p_ext text) returns boolean
set search_path = public
language sql immutable as $$
  select lower(coalesce(p_ext, '')) = any (array[
    'pdf','doc','docx','xls','xlsx','ppt','pptx','odt','ods','odp','txt','md','csv','json','rtf',
    'jpg','jpeg','png','webp','gif','heic','mp4','webm','mov','mp3','m4a','wav',
    'stl','obj','glb','gltf','3mf','step','stp','iges','igs','f3d','sldprt','sldasm','dxf','dwg',
    'kicad_pcb','kicad_sch','brd','sch','gbr','ino','py','ipynb','c','cpp','h','hpp','m','rs','js','ts','java',
    'html','htm','svg','jsx','tsx','css','go','rb','swift','kt','sql','r','jl','yaml','yml','toml','sh','v','sv','vhd','tex',
    'zip'])
$$;
grant execute on function public.project_file_ext_ok(text) to authenticated;
