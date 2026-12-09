-- Dạng bài Writing (để lọc Test bank theo Task và theo dạng).
-- Máy chủ tự đoán dạng của từng đề Writing từ tiêu đề đề + nội dung đề bài, ghi vào noi_dung.tomTat.de[i].dang (mảng).
--   Task 1: Line graph · Bar chart · Pie chart · Table · Mixed charts · Process · Map
--   Task 2: Opinion · Discussion · Advantages – Disadvantages · Problem – Solution · Two-part question
-- Muốn ép dạng: ghi tên dạng vào tiêu đề đề, VD "Đề 1 – Writing Task 2: Opinion – Education" (tiêu đề được xét trước nội dung).
-- Chạy được nhiều lần. Chạy xong, mọi đề Writing đang có được gắn dạng ngay; đề tải lên sau này tự gắn.

create or replace function public.ws_chu(khoi jsonb) returns text language sql immutable as $$
  select coalesce(string_agg(r.v->>'t', '' order by r.i), '')
  from jsonb_array_elements(case when jsonb_typeof(khoi->'r') = 'array' then khoi->'r' else '[]'::jsonb end) with ordinality as r(v, i)
$$;

create or replace function public.ws_dang_t1(t text) returns text language plpgsql immutable as $$
declare n int := 0; line bool; bar bool; pie bool; tbl bool;
begin
  t := lower(coalesce(t, ''));
  if t ~ '\mmixed\M' then return 'Mixed charts'; end if;
  if t ~ '\mmaps?\M|\m(floor|site|town|city) plans?\M' then return 'Map'; end if;
  if t ~ '\mprocess(es)?\M|\mlife ?cycle\M|\mstages?\M|\m(is|are) (made|produced|manufactured|generated|recycled)\M' then return 'Process'; end if;
  line := t ~ '\mline (graph|chart)s?\M';
  bar  := t ~ '\m(bar|column) (graph|chart)s?\M';
  pie  := t ~ '\mpie (graph|chart)s?\M';
  tbl  := t ~ '\mtables?\M';
  n := line::int + bar::int + pie::int + tbl::int;
  if n >= 2 then return 'Mixed charts'; end if;
  if line then return 'Line graph'; end if;
  if bar then return 'Bar chart'; end if;
  if pie then return 'Pie chart'; end if;
  if tbl then return 'Table'; end if;
  return null;
end $$;

create or replace function public.ws_dang_t2(t text) returns text language plpgsql immutable as $$
begin
  t := lower(coalesce(t, ''));
  if t ~ '\mtwo[- ]?part\M|\mdirect questions?\M|\mdouble question\M' then return 'Two-part question'; end if;
  if t ~ '\mdiscussion\M|\mdiscuss both\M|\mboth (these |the )?(views|opinions|sides|points of view)\M' then return 'Discussion'; end if;
  if t ~ '\madvantages?\M.*\mdisadvantages?\M|\moutweighs?\M|\mpositive or (a )?negative\M|\mbenefits?\M.*\mdrawbacks?\M|\mpros\M.*\mcons\M'
    then return 'Advantages – Disadvantages'; end if;
  if t ~ '\mproblems?\M.*\m(solutions?|solve|solved|measures)\M|\m(what are|what is) the (main )?(causes?|reasons?)\M|\mcauses of\M|\mwhat can be done\M|\msolutions?\M|\mhow (can|could) (this|these|we)\M.*\m(solved|tackled|addressed|reduced)\M'
    then return 'Problem – Solution'; end if;
  if t ~ '\magree\M|\mdisagree\M|\mto what extent\M|\mopinion essay\M|\mopinion\M' then return 'Opinion'; end if;
  if length(t) - length(replace(t, '?', '')) >= 2 then return 'Two-part question'; end if;
  return null;
end $$;

-- Gắn dạng cho mọi đề con trong noi_dung của một file Writing.
create or replace function public.ws_gan_dang(nd jsonb) returns jsonb language plpgsql immutable as $$
declare
  ds jsonb := nd #> '{de,de}';
  tt jsonb := nd #> '{tomTat,de}';
  i int; d jsonb; k jsonb; phan text; tieu text; cur text; t1 text; t2 text; x text; dang jsonb;
begin
  if coalesce(jsonb_typeof(ds), '') <> 'array' or coalesce(jsonb_typeof(tt), '') <> 'array' or jsonb_array_length(tt) = 0 then return nd; end if;
  for i in 0 .. jsonb_array_length(tt) - 1 loop
    select e into d from jsonb_array_elements(ds) e where e->>'so' = tt->i->>'so' limit 1;
    if d is null then continue; end if;
    phan := coalesce(d->>'phan', ''); tieu := coalesce(d->>'tieuDe', '');
    cur := case when phan = 'Task 2' then 'Task 2' else 'Task 1' end;
    t1 := ''; t2 := '';
    for k in select e from jsonb_array_elements(case when jsonb_typeof(d->'noiDung') = 'array' then d->'noiDung' else '[]'::jsonb end) e loop
      if k->>'k' = 'h' and coalesce(k->>'t', '') ~* '^\s*task\s*[12]\s*$' then cur := 'Task ' || substring(k->>'t' from '[12]'); continue; end if;
      if k->>'k' = 'p' then
        x := public.ws_chu(k);
        if cur = 'Task 2' then t2 := t2 || ' ' || x; else t1 := t1 || ' ' || x; end if;
      end if;
    end loop;
    dang := '[]'::jsonb;
    if phan in ('Task 1', 'Full') then
      x := coalesce(case when phan = 'Task 1' then public.ws_dang_t1(tieu) end, public.ws_dang_t1(t1));
      if x is not null then dang := dang || to_jsonb(x); end if;
    end if;
    if phan in ('Task 2', 'Full') then
      x := coalesce(case when phan = 'Task 2' then public.ws_dang_t2(tieu) end, public.ws_dang_t2(t2));
      if x is not null then dang := dang || to_jsonb(x); end if;
    end if;
    tt := jsonb_set(tt, array[i::text, 'dang'], dang);
  end loop;
  return jsonb_set(nd, '{tomTat,de}', tt);
end $$;

create or replace function public.de_gan_dang_writing() returns trigger language plpgsql as $$
begin
  if new.loai = 'Writing' then new.noi_dung := public.ws_gan_dang(new.noi_dung); end if;
  return new;
end $$;

drop trigger if exists gan_dang_writing on public.de;
create trigger gan_dang_writing before insert or update of noi_dung on public.de
  for each row execute function public.de_gan_dang_writing();

-- Gắn dạng cho các đề Writing đang có
update public.de set noi_dung = noi_dung where loai = 'Writing';
