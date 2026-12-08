-- A date as its source records it, kept when the record says more than a date
-- and its precision can: the Julian calendar (Old Style), "before", "after",
-- a range. It is written in GEDCOM's date wording, such as
-- "@#DJULIAN@ 12 MAR 1890" or "BET 1890 AND 1895".
--
-- The date columns go on holding the first date of the record, as written,
-- for the timeline. There is no constraint tying the two together: a page
-- opened before this change may still change a date without knowing of the
-- record, so the app checks that the record agrees with the date and ignores
-- one that does not (see `src/lib/dates.ts`).
alter table people
  add column birth_date_original text
    check (length(birth_date_original) <= 255),
  add column death_date_original text
    check (length(death_date_original) <= 255);

alter table partnerships
  add column start_date_original text
    check (length(start_date_original) <= 255),
  add column end_date_original text
    check (length(end_date_original) <= 255);
