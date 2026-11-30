-- Tillåt kategorin 'dessert' i saved_recipes (endast utvidgning av check-constraint)
alter table public.saved_recipes drop constraint if exists saved_recipes_category_check;
alter table public.saved_recipes add constraint saved_recipes_category_check
  check (category in ('breakfast','lunch','dinner','snack','lunchbox','dessert'));
