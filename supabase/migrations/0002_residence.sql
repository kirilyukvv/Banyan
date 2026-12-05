-- Where a person lives (or lived): a place name and its position on the map.
alter table people
  add column residence_place text,
  add column residence_lat double precision,
  add column residence_lng double precision,
  add constraint people_residence_complete check (
    (residence_place is null and residence_lat is null and residence_lng is null)
    or (residence_place is not null and residence_lat is not null and residence_lng is not null)
  ),
  add constraint people_residence_range check (
    residence_lat between -90 and 90 and residence_lng between -180 and 180
  );
