create table if not exists magnolia_register (
  id integer primary key,
  saved text not null,
  book jsonb not null
);
