-- A partnership that is over (divorce or separation). The end date is
-- optional, so "ended" is kept on its own.
alter table partnerships add column ended boolean not null default false;
update partnerships set ended = true where end_date is not null;
