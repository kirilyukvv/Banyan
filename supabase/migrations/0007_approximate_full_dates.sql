-- "Approximate" may now go with a month or a full date, not only a year.
alter type date_precision add value if not exists 'about_month';
alter type date_precision add value if not exists 'about_exact';
