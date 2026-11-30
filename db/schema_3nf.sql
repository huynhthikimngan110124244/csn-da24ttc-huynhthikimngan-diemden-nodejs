-- PostgreSQL database dump
-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11
-- Started on 2026-11-30 15:38:15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 5 (class 2615 OID 2200)
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- TOC entry 5074 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- TOC entry 245 (class 1255 OID 16719)
-- Name: check_area_hierarchy(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_area_hierarchy() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.level IS DISTINCT FROM OLD.level THEN
            RAISE EXCEPTION 'Không được thay đổi cấp hành chính của đơn vị đã tạo' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF NEW.level = 'ward' THEN
        PERFORM 1 FROM public.areas
        WHERE id = NEW.parent_id AND level = 'province' FOR KEY SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Xã/phường phải trực thuộc một tỉnh' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;


--
-- TOC entry 247 (class 1255 OID 16721)
-- Name: check_destination_area(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_destination_area() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.area_id IS NOT NULL THEN
        PERFORM 1
        FROM public.areas
        WHERE id = NEW.area_id
        AND level IN ('province', 'ward')
        FOR KEY SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Điểm đến phải tham chiếu đến tỉnh hoặc xã/phường hợp lệ'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


--
-- TOC entry 246 (class 1255 OID 16723)
-- Name: update_destination_time(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_destination_time() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;


SET default_table_access_method = heap;

--
-- TOC entry 220 (class 1259 OID 16547)
-- Name: areas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.areas (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    level character varying(10) NOT NULL,
    parent_id integer,
    CONSTRAINT areas_hierarchy_check CHECK (((((level)::text = 'province'::text) AND (parent_id IS NULL)) OR (((level)::text = 'ward'::text) AND (parent_id IS NOT NULL) AND (parent_id <> id)))),
    CONSTRAINT areas_level_check CHECK (((level)::text = ANY ((ARRAY['province'::character varying, 'ward'::character varying])::text[]))),
    CONSTRAINT areas_name_check CHECK ((btrim((name)::text) <> ''::text))
);


--
-- TOC entry 219 (class 1259 OID 16546)
-- Name: areas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.areas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5075 (class 0 OID 0)
-- Dependencies: 219
-- Name: areas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.areas_id_seq OWNED BY public.areas.id;


--
-- TOC entry 222 (class 1259 OID 16564)
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    name character varying(80) NOT NULL,
    slug character varying(100) NOT NULL,
    description text,
    status character varying(10) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT categories_name_check CHECK ((btrim((name)::text) <> ''::text)),
    CONSTRAINT categories_slug_check CHECK ((btrim((slug)::text) <> ''::text)),
    CONSTRAINT categories_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'inactive'::character varying])::text[])))
);


--
-- TOC entry 221 (class 1259 OID 16563)
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5076 (class 0 OID 0)
-- Dependencies: 221
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;


--
-- TOC entry 234 (class 1259 OID 16704)
-- Name: data_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.data_sources (
    id integer NOT NULL,
    destination_id integer NOT NULL,
    source_name character varying(150) NOT NULL,
    source_url character varying(500),
    retrieved_at date,
    note text,
    CONSTRAINT data_sources_source_name_check CHECK ((btrim((source_name)::text) <> ''::text)),
    CONSTRAINT data_sources_source_url_check CHECK (((source_url)::text ~* '^https?://[^[:space:]]+$'::text))
);


--
-- TOC entry 233 (class 1259 OID 16703)
-- Name: data_sources_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.data_sources_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5077 (class 0 OID 0)
-- Dependencies: 233
-- Name: data_sources_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.data_sources_id_seq OWNED BY public.data_sources.id;


--
-- TOC entry 231 (class 1259 OID 16667)
-- Name: destination_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.destination_images (
    id integer NOT NULL,
    destination_id integer NOT NULL,
    file_path character varying(300) NOT NULL,
    caption character varying(200),
    image_source character varying(300) NOT NULL,
    is_cover boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    CONSTRAINT destination_images_file_path_check CHECK ((btrim((file_path)::text) <> ''::text)),
    CONSTRAINT destination_images_image_source_check CHECK ((btrim((image_source)::text) <> ''::text)),
    CONSTRAINT destination_images_sort_order_check CHECK ((sort_order >= 0))
);


--
-- TOC entry 230 (class 1259 OID 16666)
-- Name: destination_images_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.destination_images_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5078 (class 0 OID 0)
-- Dependencies: 230
-- Name: destination_images_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.destination_images_id_seq OWNED BY public.destination_images.id;


--
-- TOC entry 232 (class 1259 OID 16688)
-- Name: destination_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.destination_services (
    destination_id integer NOT NULL,
    service_id integer NOT NULL
);


--
-- TOC entry 228 (class 1259 OID 16613)
-- Name: destinations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.destinations (
    id integer NOT NULL,
    category_id integer NOT NULL,
    area_id integer,
    created_by integer,
    name character varying(200) NOT NULL,
    slug character varying(220) NOT NULL,
    short_desc character varying(300),
    description text,
    address character varying(300),
    latitude numeric(9,6),
    longitude numeric(9,6),
    status character varying(10) DEFAULT 'draft'::character varying NOT NULL,
    opening_hours character varying(200),
    ticket_price numeric(12,0),
    price_note character varying(200),
    visit_duration_min integer,
    phone character varying(30),
    website character varying(300),
    social_url character varying(300),
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT destinations_coordinates_check CHECK (((latitude IS NULL) = (longitude IS NULL))),
    CONSTRAINT destinations_latitude_check CHECK (((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric))),
    CONSTRAINT destinations_longitude_check CHECK (((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric))),
    CONSTRAINT destinations_name_check CHECK ((btrim((name)::text) <> ''::text)),
    CONSTRAINT destinations_slug_check CHECK ((btrim((slug)::text) <> ''::text)),
    CONSTRAINT destinations_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT destinations_ticket_price_check CHECK (((ticket_price >= (0)::numeric) AND (ticket_price <> 'NaN'::numeric))),
    CONSTRAINT destinations_timestamp_check CHECK ((updated_at >= created_at)),
    CONSTRAINT destinations_visit_duration_min_check CHECK ((visit_duration_min > 0))
);


--
-- TOC entry 227 (class 1259 OID 16612)
-- Name: destinations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.destinations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5079 (class 0 OID 0)
-- Dependencies: 227
-- Name: destinations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.destinations_id_seq OWNED BY public.destinations.id;


--
-- TOC entry 229 (class 1259 OID 16650)
-- Name: favorites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.favorites (
    user_id integer NOT NULL,
    destination_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- TOC entry 226 (class 1259 OID 16601)
-- Name: services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.services (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    status character varying(10) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT services_name_check CHECK ((btrim((name)::text) <> ''::text)),
    CONSTRAINT services_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'inactive'::character varying])::text[])))
);


--
-- TOC entry 225 (class 1259 OID 16600)
-- Name: services_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.services_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5080 (class 0 OID 0)
-- Dependencies: 225
-- Name: services_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.services_id_seq OWNED BY public.services.id;


--
-- TOC entry 224 (class 1259 OID 16581)
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    email character varying(150) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(100) NOT NULL,
    role character varying(10) DEFAULT 'user'::character varying NOT NULL,
    status character varying(10) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_email_check CHECK (((email)::text ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'::text)),
    CONSTRAINT users_full_name_check CHECK ((btrim((full_name)::text) <> ''::text)),
    CONSTRAINT users_password_hash_check CHECK ((btrim((password_hash)::text) <> ''::text)),
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'user'::character varying])::text[]))),
    CONSTRAINT users_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'inactive'::character varying])::text[])))
);


--
-- TOC entry 223 (class 1259 OID 16580)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5081 (class 0 OID 0)
-- Dependencies: 223
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 235 (class 1259 OID 16725)
-- Name: v_destinations; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_destinations AS
 SELECT d.id,
    d.category_id,
    d.area_id,
    d.created_by,
    d.name,
    d.slug,
    d.short_desc,
    d.description,
    d.address,
    d.latitude,
    d.longitude,
    d.status,
    d.opening_hours,
    d.ticket_price,
    d.price_note,
    d.visit_duration_min,
    d.phone,
    d.website,
    d.social_url,
    d.created_at,
    d.updated_at,
    CASE
    WHEN a.level = 'ward' THEN a.name
    ELSE NULL
END AS ward,
CASE
    WHEN a.level = 'province' THEN a.name
    WHEN a.level = 'ward' THEN p.name
    ELSE NULL
END AS province
   FROM ((public.destinations d
     LEFT JOIN public.areas a ON ((d.area_id = a.id)))
     LEFT JOIN public.areas p ON ((a.parent_id = p.id)));


--
-- TOC entry 4823 (class 2604 OID 16550)
-- Name: areas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas ALTER COLUMN id SET DEFAULT nextval('public.areas_id_seq'::regclass);


--
-- TOC entry 4824 (class 2604 OID 16567)
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);


--
-- TOC entry 4840 (class 2604 OID 16707)
-- Name: data_sources id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_sources ALTER COLUMN id SET DEFAULT nextval('public.data_sources_id_seq'::regclass);


--
-- TOC entry 4837 (class 2604 OID 16670)
-- Name: destination_images id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_images ALTER COLUMN id SET DEFAULT nextval('public.destination_images_id_seq'::regclass);


--
-- TOC entry 4832 (class 2604 OID 16616)
-- Name: destinations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations ALTER COLUMN id SET DEFAULT nextval('public.destinations_id_seq'::regclass);


--
-- TOC entry 4830 (class 2604 OID 16604)
-- Name: services id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services ALTER COLUMN id SET DEFAULT nextval('public.services_id_seq'::regclass);


--
-- TOC entry 4826 (class 2604 OID 16584)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 4869 (class 2606 OID 16555)
-- Name: areas areas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_pkey PRIMARY KEY (id);


--
-- TOC entry 4874 (class 2606 OID 16577)
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- TOC entry 4876 (class 2606 OID 16575)
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- TOC entry 4878 (class 2606 OID 16579)
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);


--
-- TOC entry 4908 (class 2606 OID 16713)
-- Name: data_sources data_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_sources
    ADD CONSTRAINT data_sources_pkey PRIMARY KEY (id);


--
-- TOC entry 4900 (class 2606 OID 16681)
-- Name: destination_images destination_images_destination_id_file_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_images
    ADD CONSTRAINT destination_images_destination_id_file_path_key UNIQUE (destination_id, file_path);


--
-- TOC entry 4902 (class 2606 OID 16679)
-- Name: destination_images destination_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_images
    ADD CONSTRAINT destination_images_pkey PRIMARY KEY (id);


--
-- TOC entry 4905 (class 2606 OID 16692)
-- Name: destination_services destination_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_services
    ADD CONSTRAINT destination_services_pkey PRIMARY KEY (destination_id, service_id);


--
-- TOC entry 4889 (class 2606 OID 16632)
-- Name: destinations destinations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations
    ADD CONSTRAINT destinations_pkey PRIMARY KEY (id);


--
-- TOC entry 4891 (class 2606 OID 16634)
-- Name: destinations destinations_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations
    ADD CONSTRAINT destinations_slug_key UNIQUE (slug);


--
-- TOC entry 4897 (class 2606 OID 16655)
-- Name: favorites favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_pkey PRIMARY KEY (user_id, destination_id);


--
-- TOC entry 4885 (class 2606 OID 16611)
-- Name: services services_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_name_key UNIQUE (name);


--
-- TOC entry 4887 (class 2606 OID 16609)
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- TOC entry 4880 (class 2606 OID 16598)
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- TOC entry 4883 (class 2606 OID 16596)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4870 (class 1259 OID 16561)
-- Name: areas_province_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX areas_province_unique ON public.areas USING btree (lower(btrim((name)::text))) WHERE ((level)::text = 'province'::text);


--
-- TOC entry 4871 (class 1259 OID 16562)
-- Name: areas_ward_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX areas_ward_unique ON public.areas USING btree (parent_id, lower(btrim((name)::text))) WHERE ((level)::text = 'ward'::text);


--
-- TOC entry 4903 (class 1259 OID 16687)
-- Name: destination_one_cover_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX destination_one_cover_unique ON public.destination_images USING btree (destination_id) WHERE is_cover;


--
-- TOC entry 4872 (class 1259 OID 16730)
-- Name: idx_areas_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_areas_parent ON public.areas USING btree (parent_id);


--
-- TOC entry 4909 (class 1259 OID 16737)
-- Name: idx_data_sources_destination; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_data_sources_destination ON public.data_sources USING btree (destination_id);


--
-- TOC entry 4906 (class 1259 OID 16736)
-- Name: idx_destination_services_service; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_destination_services_service ON public.destination_services USING btree (service_id);


--
-- TOC entry 4892 (class 1259 OID 16732)
-- Name: idx_destinations_area; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_destinations_area ON public.destinations USING btree (area_id);


--
-- TOC entry 4893 (class 1259 OID 16731)
-- Name: idx_destinations_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_destinations_category ON public.destinations USING btree (category_id);


--
-- TOC entry 4894 (class 1259 OID 16733)
-- Name: idx_destinations_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_destinations_created_by ON public.destinations USING btree (created_by);


--
-- TOC entry 4895 (class 1259 OID 16734)
-- Name: idx_destinations_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_destinations_status ON public.destinations USING btree (status);


--
-- TOC entry 4898 (class 1259 OID 16735)
-- Name: idx_favorites_destination; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_favorites_destination ON public.favorites USING btree (destination_id);


--
-- TOC entry 4881 (class 1259 OID 16599)
-- Name: users_email_lower_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_lower_unique ON public.users USING btree (lower((email)::text));


--
-- TOC entry 4920 (class 2620 OID 16720)
-- Name: areas trg_check_area_hierarchy; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_check_area_hierarchy BEFORE INSERT OR UPDATE ON public.areas FOR EACH ROW EXECUTE FUNCTION public.check_area_hierarchy();


--
-- TOC entry 4921 (class 2620 OID 16722)
-- Name: destinations trg_check_destination_area; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_check_destination_area BEFORE INSERT OR UPDATE ON public.destinations FOR EACH ROW EXECUTE FUNCTION public.check_destination_area();


--
-- TOC entry 4922 (class 2620 OID 16724)
-- Name: destinations trg_update_destination_time; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_destination_time BEFORE UPDATE ON public.destinations FOR EACH ROW EXECUTE FUNCTION public.update_destination_time();


--
-- TOC entry 4910 (class 2606 OID 16556)
-- Name: areas areas_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.areas(id);


--
-- TOC entry 4919 (class 2606 OID 16714)
-- Name: data_sources data_sources_destination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_sources
    ADD CONSTRAINT data_sources_destination_id_fkey FOREIGN KEY (destination_id) REFERENCES public.destinations(id) ON DELETE CASCADE;


--
-- TOC entry 4916 (class 2606 OID 16682)
-- Name: destination_images destination_images_destination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_images
    ADD CONSTRAINT destination_images_destination_id_fkey FOREIGN KEY (destination_id) REFERENCES public.destinations(id) ON DELETE CASCADE;


--
-- TOC entry 4917 (class 2606 OID 16693)
-- Name: destination_services destination_services_destination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_services
    ADD CONSTRAINT destination_services_destination_id_fkey FOREIGN KEY (destination_id) REFERENCES public.destinations(id) ON DELETE CASCADE;


--
-- TOC entry 4918 (class 2606 OID 16698)
-- Name: destination_services destination_services_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destination_services
    ADD CONSTRAINT destination_services_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id);


--
-- TOC entry 4911 (class 2606 OID 16640)
-- Name: destinations destinations_area_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations
    ADD CONSTRAINT destinations_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.areas(id);


--
-- TOC entry 4912 (class 2606 OID 16635)
-- Name: destinations destinations_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations
    ADD CONSTRAINT destinations_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- TOC entry 4913 (class 2606 OID 16645)
-- Name: destinations destinations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.destinations
    ADD CONSTRAINT destinations_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- TOC entry 4914 (class 2606 OID 16661)
-- Name: favorites favorites_destination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_destination_id_fkey FOREIGN KEY (destination_id) REFERENCES public.destinations(id) ON DELETE CASCADE;


--
-- TOC entry 4915 (class 2606 OID 16656)
-- Name: favorites favorites_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

-- Completed on 2026-11-30 15:38:15
-- PostgreSQL database dump complete

