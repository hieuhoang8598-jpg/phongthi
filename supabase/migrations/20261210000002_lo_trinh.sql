-- =====================================================================
-- Nội dung từng buổi học (thầy chốt 10/12/2026)
--
--  * lo_trinh: lộ trình mẫu của mỗi khóa (nhập sẵn từ file "Lộ trình các khóa" + tờ Lộ trình đào tạo).
--  * lop.noi_dung: nội dung từng buổi của riêng lớp đó, thứ tự trong danh sách = buổi 1, 2, 3…
--    Lớp mới tự chép từ mẫu của khóa; sau đó sửa mẫu không ảnh hưởng lớp đã có, và ngược lại.
--  * Mỗi buổi: { "ma": ["W01"], "ten": "…", "kt": true nếu là buổi kiểm tra, "hw": ["TL-HW05"] bài về nhà gắn thêm }.
--    Số trong mã là buổi của riêng kỹ năng đó (W01 = buổi Writing đầu tiên). Bài về nhà TL-W01-HW đi theo mã W01,
--    nên dời W01 sang buổi khác thì bài về nhà đi theo.
--  * Ai đăng nhập cũng đọc được; chỉ thầy sửa.
-- Chạy lại nhiều lần không sao (không ghi đè nội dung thầy đã sửa).
-- =====================================================================

create table if not exists public.lo_trinh (
  khoa      text primary key references public.khoa_hoc (ten) on update cascade on delete cascade,
  ds        jsonb not null default '[]' check (jsonb_typeof(ds) = 'array'),
  cap_nhat  timestamptz not null default now()
);
alter table public.lo_trinh enable row level security;
drop policy if exists doc on public.lo_trinh;
drop policy if exists thay_sua on public.lo_trinh;
create policy doc on public.lo_trinh for select to authenticated using (true);
create policy thay_sua on public.lo_trinh for all to authenticated using (public.la_thay()) with check (public.la_thay());
revoke all on public.lo_trinh from anon;
grant select, insert, update, delete on public.lo_trinh to authenticated;
grant all on public.lo_trinh to service_role;

insert into public.lo_trinh (khoa, ds) select x.khoa, x.ds::jsonb from (values
  ('Nhóm lửa', $j$[
    {"ma": ["P01"], "ten": "Thành phần cấu âm & phụ âm cơ bản"},
    {"ma": ["P02"], "ten": "Các phụ âm khó, âm cuối, cụm phụ âm"},
    {"ma": ["P03"], "ten": "Nguyên âm"},
    {"ma": ["P04"], "ten": "Trọng âm từ"},
    {"ma": ["P05"], "ten": "Nhịp điệu câu"},
    {"ma": ["G01"], "ten": "Từ loại và vị trí"},
    {"ma": ["G02"], "ten": "5 mẫu câu cơ bản"},
    {"ma": ["G03"], "ten": "Cụm danh từ"},
    {"ma": ["G04"], "ten": "Tính từ, trạng từ và so sánh"},
    {"ma": ["G05"], "ten": "Giới từ"},
    {"ma": ["G06"], "ten": "Timeline và các tính chất của dòng thời gian"},
    {"ma": ["G07"], "ten": "Tính chất đơn · Hiện tại đơn"},
    {"ma": ["G08"], "ten": "Tính chất đơn · Quá khứ đơn + Tương lai đơn"},
    {"ma": ["G09"], "ten": "Tính chất tiếp diễn"},
    {"ma": ["G10"], "ten": "Tính chất hoàn thành"},
    {"ma": ["G11"], "ten": "Tính chất hoàn thành tiếp diễn"},
    {"ma": ["G12"], "ten": "Ôn tập + hòa hợp chủ ngữ động từ"},
    {"ma": ["G13"], "ten": "Động từ khuyết thiếu"},
    {"ma": ["G14"], "ten": "V-ing or to V?"},
    {"ma": ["G15"], "ten": "Câu bị động"},
    {"ma": ["G16"], "ten": "Câu hỏi"},
    {"ma": ["G17"], "ten": "Câu ghép"},
    {"ma": ["G18"], "ten": "Mệnh đề trạng ngữ"},
    {"ma": ["G19"], "ten": "Mệnh đề quan hệ (1)"},
    {"ma": ["G20"], "ten": "Mệnh đề quan hệ (2)"},
    {"ma": ["G21"], "ten": "Câu điều kiện + wish"},
    {"ma": ["G22"], "ten": "Mệnh đề danh từ + câu tường thuật"},
    {"ma": ["G23"], "ten": "Cấu trúc hay gặp trong đề thi"},
    {"ma": [], "ten": "Tổng ôn theo lỗi sai của từng em"},
    {"ma": [], "ten": "Thi cuối khóa, chữa bài", "kt": true}
  ]$j$),
  ('Thắp lửa', $j$[
    {"ma": ["L01"], "ten": "Decoding & Dictation"},
    {"ma": ["L02"], "ten": "Predicting & Selective Listening"},
    {"ma": ["L03"], "ten": "Following the speech"},
    {"ma": ["L04"], "ten": "Information retention"},
    {"ma": ["L05"], "ten": "Summarizing"},
    {"ma": ["L06"], "ten": "Inferring"},
    {"ma": ["L07"], "ten": "Gap filling"},
    {"ma": ["L08"], "ten": "Multiple choice"},
    {"ma": ["L09"], "ten": "Matching"},
    {"ma": ["L10"], "ten": "Common mistakes"},
    {"ma": ["R01"], "ten": "Keywording"},
    {"ma": ["R02"], "ten": "Locating information"},
    {"ma": ["R03"], "ten": "Meaning guessing / inference"},
    {"ma": ["R04"], "ten": "Sentence simplifying"},
    {"ma": ["R05"], "ten": "Transition words"},
    {"ma": ["R06"], "ten": "Question - text matching"},
    {"ma": ["R07"], "ten": "Trap spotting"},
    {"ma": ["W01"], "ten": "Task 1 · Graph decoding & identifying key features"},
    {"ma": ["W02"], "ten": "Task 1 · Selecting and reporting figures (1)"},
    {"ma": ["W03"], "ten": "Task 1 · Selecting and reporting figures (2)"},
    {"ma": ["W04"], "ten": "Task 1 · Making comparisons"},
    {"ma": ["W05"], "ten": "Task 1 · Raw writing"},
    {"ma": ["W06"], "ten": "Task 1 · Polishing"},
    {"ma": ["W07"], "ten": "Task 2 · Task understanding & analysis"},
    {"ma": ["W08"], "ten": "Task 2 · Introduction & Conclusion writing"},
    {"ma": ["W09"], "ten": "Task 2 · Body paragraph (1)"},
    {"ma": ["W10"], "ten": "Task 2 · Body paragraph (2)"},
    {"ma": ["S01"], "ten": "Shadowing · Syllables, words, word phrases and short sentences"},
    {"ma": ["S02"], "ten": "Shadowing · Complex words, phrases and long sentences"},
    {"ma": ["S03"], "ten": "Shadowing · Passage and longer utterances"},
    {"ma": ["S04"], "ten": "Responding · Fillers & common topics (1)"},
    {"ma": ["S05"], "ten": "Responding · Common topics (2)"},
    {"ma": ["S06"], "ten": "Responding · Uncommon topics"},
    {"ma": ["S07"], "ten": "Extending techniques · Speaking part 1"},
    {"ma": ["S08"], "ten": "Intensive practice · Speaking part 1 (1)"},
    {"ma": ["S09"], "ten": "Intensive practice · Speaking part 1 (2)"},
    {"ma": ["S10"], "ten": "Intensive practice · Speaking part 1 (3)"},
    {"ma": ["S11"], "ten": "Story telling & note taking · Speaking part 2"},
    {"ma": ["S12"], "ten": "Intensive practice · Speaking part 2 (1)"},
    {"ma": ["S13"], "ten": "Intensive practice · Speaking part 2 (2)"}
  ]$j$),
  ('Bùng cháy', $j$[
    {"ma": [], "ten": "Mock test Listening, Reading, Writing", "kt": true},
    {"ma": [], "ten": "Mock test Speaking & xây dựng bản đồ lỗi", "kt": true},
    {"ma": ["L01"], "ten": "Sorting options · sàng lọc thông tin sai"},
    {"ma": ["R01"], "ten": "Linear questions"},
    {"ma": ["W01"], "ten": "Task 1: Lựa chọn số liệu & tinh gọn bài viết (1)"},
    {"ma": ["S01"], "ten": "Part 1 + 2: Ôn tập"},
    {"ma": ["L02"], "ten": "Part 3: Discussion listening"},
    {"ma": ["R02"], "ten": "Nonlinear questions (matching types)"},
    {"ma": ["W02"], "ten": "Task 1: Lựa chọn số liệu & tinh gọn bài viết (2)"},
    {"ma": ["S02"], "ten": "Part 3: Techniques for extending (1)"},
    {"ma": ["L03"], "ten": "Part 4: Lecture listening"},
    {"ma": ["R03"], "ten": "Nonlinear questions (2)"},
    {"ma": ["W03"], "ten": "Task 2: Task response"},
    {"ma": ["S03"], "ten": "Part 3: Techniques for extending (2)"},
    {"ma": ["L04"], "ten": "Part 3 + 4: Intensive practice"},
    {"ma": ["R04"], "ten": "Timing strategy"},
    {"ma": ["W04"], "ten": "Task 2: Coherence & Cohesion"},
    {"ma": ["S04"], "ten": "Vocab upgradation (1)"},
    {"ma": ["W05"], "ten": "Timing strategy"},
    {"ma": ["S05"], "ten": "Vocab upgradation (2)"},
    {"ma": [], "ten": "Mock test 1: Listening, Reading, Writing", "kt": true},
    {"ma": [], "ten": "Chữa mock 1 + thi thử Speaking"},
    {"ma": [], "ten": "Mock test 2: Listening, Reading, Writing", "kt": true},
    {"ma": [], "ten": "Chữa mock 2 + thi thử Speaking"},
    {"ma": [], "ten": "Mock test 3: Listening, Reading, Writing", "kt": true},
    {"ma": [], "ten": "Chữa mock 3 + thi thử Speaking"},
    {"ma": [], "ten": "Chữa đề Writing + các lưu ý (1)"},
    {"ma": [], "ten": "Chữa đề Writing + các lưu ý (2)"},
    {"ma": [], "ten": "Kế hoạch tự ôn tập cho từng học viên"}
  ]$j$)
) as x (khoa, ds)
on conflict (khoa) do nothing;

-- ---------- Nội dung riêng của từng lớp ----------
alter table public.lop add column if not exists noi_dung jsonb;
alter table public.lop drop constraint if exists noi_dung_hop_le;
alter table public.lop add constraint noi_dung_hop_le check (noi_dung is null or jsonb_typeof(noi_dung) = 'array');

-- Lớp mới (hoặc lớp vừa được gắn khóa) tự chép lộ trình mẫu.
create or replace function public.chep_lo_trinh() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.noi_dung is null and new.khoa is not null then
    select l.ds into new.noi_dung from public.lo_trinh l where l.khoa = new.khoa;
  end if;
  return new;
end;
$$;
revoke execute on function public.chep_lo_trinh() from anon, authenticated, public;
drop trigger if exists chep_lo_trinh on public.lop;
create trigger chep_lo_trinh before insert or update of khoa on public.lop
  for each row execute function public.chep_lo_trinh();

-- Lớp đang có: chép mẫu một lần.
update public.lop p set noi_dung = l.ds from public.lo_trinh l where p.noi_dung is null and l.khoa = p.khoa;
