-- Don't allow duplicate available listings for the same ticket. 
CREATE UNIQUE INDEX unique_available_ticket ON ticket_listings (event_id, seat_id)
WHERE status = 'available';

-- Speed up upcoming event searches and sorting.
CREATE INDEX idx_events_date
ON events (event_date, id);

-- Speed up finding available tickets for an event,
-- particularly when sorting by price.
CREATE INDEX idx_listings_event_price
ON ticket_listings (event_id, price, id)
WHERE status = 'available';

-- Speed up order lookups by buyer.
CREATE INDEX idx_orders_buyer
ON orders (buyer_id);