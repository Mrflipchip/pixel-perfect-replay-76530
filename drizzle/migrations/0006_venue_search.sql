CREATE TABLE public.venues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), name text NOT NULL,
 address text, area text, lat double precision CHECK (lat BETWEEN -90 AND 90), lng double precision CHECK (lng BETWEEN -180 AND 180),
 kind text CHECK(kind IN ('bar','gallery','rooftop','coworking','restaurant','loft','event_space','other')),
 capacity_seated int CHECK(capacity_seated >= 0), capacity_standing int CHECK(capacity_standing >= 0), min_spend_usd int CHECK(min_spend_usd >= 0),
 price_band int CHECK(price_band BETWEEN 1 AND 4), photo_url text, website text, maps_url text, google_place_id text UNIQUE,
 source text NOT NULL CHECK(source IN ('sample','google','manual')), is_sample boolean NOT NULL DEFAULT false,
 photo_attributions jsonb NOT NULL DEFAULT '[]'::jsonb,
 search_query text,
 fetched_at timestamptz
);
GRANT ALL ON public.venues TO service_role;
REVOKE ALL ON public.venues FROM anon, authenticated;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
CREATE INDEX venues_search_cache_idx ON public.venues(search_query, fetched_at) WHERE source='google';
CREATE TABLE public.event_venue (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'shortlisted' CHECK(status IN ('shortlisted','enquired','holding','booked','dropped')),
 contact_name text, contact_email text, deposit_due date, confirmed_capacity int CHECK(confirmed_capacity >= 0), quoted_min_spend_usd int CHECK(quoted_min_spend_usd >= 0),
 notes text, enquired_at timestamptz, UNIQUE(event_id,venue_id)
);
GRANT ALL ON public.event_venue TO service_role;
REVOKE ALL ON public.event_venue FROM anon, authenticated;
ALTER TABLE public.event_venue ENABLE ROW LEVEL SECURITY;
CREATE INDEX event_venue_event_id_idx ON public.event_venue(event_id);
CREATE INDEX event_venue_venue_id_idx ON public.event_venue(venue_id);
CREATE TRIGGER event_venue_updated_at BEFORE UPDATE ON public.event_venue FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
INSERT INTO public.venues(id,name,address,area,lat,lng,kind,capacity_seated,capacity_standing,min_spend_usd,price_band,source,is_sample) VALUES
 ('60000000-0000-4000-8000-000000000001','Mosaic Room Gallery',NULL,'Chelsea',40.7484,-74.0031,'gallery',60,100,3000,3,'sample',true),
 ('60000000-0000-4000-8000-000000000002','Lantern Works Loft',NULL,'Flatiron',40.7411,-73.9897,'coworking',80,140,NULL,2,'sample',true),
 ('60000000-0000-4000-8000-000000000003','Juniper Back Room',NULL,'Lower East Side',40.7192,-73.9875,'bar',30,55,1500,2,'sample',true),
 ('60000000-0000-4000-8000-000000000004','Skyline Orchard Roof',NULL,'Williamsburg',40.7168,-73.9603,'rooftop',100,200,7500,4,'sample',true),
 ('60000000-0000-4000-8000-000000000005','Clover Table Room',NULL,'West Village',40.7337,-74.0048,'restaurant',40,65,2500,3,'sample',true),
 ('60000000-0000-4000-8000-000000000006','Paperlight Event Loft',NULL,'SoHo',40.7249,-74.0018,'loft',90,160,NULL,3,'sample',true),
 ('60000000-0000-4000-8000-000000000007','Bridgehouse Studio',NULL,'DUMBO',40.7033,-73.9894,'coworking',NULL,NULL,NULL,1,'sample',true),
 ('60000000-0000-4000-8000-000000000008','Copper Finch Lounge',NULL,'Midtown East',40.7541,-73.9707,'bar',70,110,4000,3,'sample',true);
COMMENT ON TABLE public.venues IS 'Fictional sample records are labelled. Google photo attribution and lookup timestamps support attribution and bounded cache retention.';
COMMENT ON TABLE public.event_venue IS 'Private event shortlist. Server functions verify event organiser capability before reading or modifying booking details.';