-- Venue ratings: a category can be marked N/A (stored as 0: you didn't use public transit, say),
-- and a rating can carry a short note. Empty (null) still means not rated.
alter table public.venue_ratings add column if not exists note text check (char_length(note) <= 1000);
alter table public.venue_ratings
  drop constraint if exists venue_ratings_food_check, add constraint venue_ratings_food_check check (food between 0 and 5),
  drop constraint if exists venue_ratings_seating_check, add constraint venue_ratings_seating_check check (seating between 0 and 5),
  drop constraint if exists venue_ratings_amenities_check, add constraint venue_ratings_amenities_check check (amenities between 0 and 5),
  drop constraint if exists venue_ratings_parking_check, add constraint venue_ratings_parking_check check (parking between 0 and 5),
  drop constraint if exists venue_ratings_transit_check, add constraint venue_ratings_transit_check check (transit between 0 and 5);
