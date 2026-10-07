--
-- PostgreSQL database dump
--

\restrict QKx80t0eTwZyEZHGlSltfiYGmvgR94c4frGRJhVKI5zZXgN7B9Fqh0DbOnsvXao

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-08-27 12:35:25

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
-- TOC entry 912 (class 1247 OID 16635)
-- Name: provider_availability_status_enum; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.provider_availability_status_enum AS ENUM (
    'blocked',
    'booked'
);


ALTER TYPE public.provider_availability_status_enum OWNER TO postgres;

--
-- TOC entry 873 (class 1247 OID 16391)
-- Name: provider_id_type_enum; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.provider_id_type_enum AS ENUM (
    'Aadhaar',
    'PAN Card',
    'Voter ID'
);


ALTER TYPE public.provider_id_type_enum OWNER TO postgres;

--
-- TOC entry 876 (class 1247 OID 16398)
-- Name: provider_status_enum; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.provider_status_enum AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public.provider_status_enum OWNER TO postgres;

--
-- TOC entry 879 (class 1247 OID 16406)
-- Name: service_mode_enum; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.service_mode_enum AS ENUM (
    'home_visit',
    'at_shop',
    'online'
);


ALTER TYPE public.service_mode_enum OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 220 (class 1259 OID 16414)
-- Name: categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    slug character varying(120) NOT NULL,
    icon character varying(50),
    image_url character varying(255),
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.categories OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 16413)
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.categories_id_seq OWNER TO postgres;

--
-- TOC entry 5178 (class 0 OID 0)
-- Dependencies: 219
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;


--
-- TOC entry 230 (class 1259 OID 16506)
-- Name: enquiries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.enquiries (
    id integer NOT NULL,
    provider_id integer NOT NULL,
    service_id integer,
    user_id integer,
    customer_name character varying(150) NOT NULL,
    customer_phone character varying(15) NOT NULL,
    message text NOT NULL,
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.enquiries OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 16505)
-- Name: enquiries_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.enquiries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.enquiries_id_seq OWNER TO postgres;

--
-- TOC entry 5179 (class 0 OID 0)
-- Dependencies: 229
-- Name: enquiries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.enquiries_id_seq OWNED BY public.enquiries.id;


--
-- TOC entry 238 (class 1259 OID 16613)
-- Name: favorites; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.favorites (
    id integer NOT NULL,
    user_id integer NOT NULL,
    service_id integer NOT NULL,
    service_name character varying(150),
    category_name character varying(150)
);


ALTER TABLE public.favorites OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 16612)
-- Name: favorites_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.favorites_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.favorites_id_seq OWNER TO postgres;

--
-- TOC entry 5180 (class 0 OID 0)
-- Dependencies: 237
-- Name: favorites_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.favorites_id_seq OWNED BY public.favorites.id;


--
-- TOC entry 236 (class 1259 OID 16590)
-- Name: offers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.offers (
    id integer NOT NULL,
    service_id integer NOT NULL,
    offer_name character varying(150) NOT NULL,
    price_min numeric(10,2) NOT NULL,
    price_max numeric(10,2) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.offers OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 16589)
-- Name: offers_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.offers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.offers_id_seq OWNER TO postgres;

--
-- TOC entry 5181 (class 0 OID 0)
-- Dependencies: 235
-- Name: offers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.offers_id_seq OWNED BY public.offers.id;


--
-- TOC entry 224 (class 1259 OID 16448)
-- Name: otp_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.otp_tokens (
    id integer NOT NULL,
    phone character varying(15),
    otp character varying(6)
);


ALTER TABLE public.otp_tokens OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 16447)
-- Name: otp_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.otp_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.otp_tokens_id_seq OWNER TO postgres;

--
-- TOC entry 5182 (class 0 OID 0)
-- Dependencies: 223
-- Name: otp_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.otp_tokens_id_seq OWNED BY public.otp_tokens.id;


--
-- TOC entry 240 (class 1259 OID 16640)
-- Name: provider_availability; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.provider_availability (
    id integer NOT NULL,
    provider_id integer NOT NULL,
    date date NOT NULL,
    status public.provider_availability_status_enum DEFAULT 'blocked'::public.provider_availability_status_enum NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.provider_availability OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 16639)
-- Name: provider_availability_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.provider_availability ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.provider_availability_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 226 (class 1259 OID 16457)
-- Name: providers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.providers (
    id integer NOT NULL,
    full_name character varying(150) NOT NULL,
    phone character varying(15),
    email character varying(150),
    city character varying(100) NOT NULL,
    pin_code character varying(10),
    category_id integer,
    bio text,
    service_description text,
    id_type public.provider_id_type_enum,
    id_document_url character varying(255),
    status public.provider_status_enum,
    rejection_reason text,
    is_available boolean,
    is_phone_verified boolean,
    avg_rating numeric(2,1),
    ratings_count integer,
    completed_enquiries_count integer,
    profile_image character varying(255),
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    deletion_requested_at timestamp without time zone,
    permanent_delete_at timestamp without time zone
);


ALTER TABLE public.providers OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 16456)
-- Name: providers_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.providers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.providers_id_seq OWNER TO postgres;

--
-- TOC entry 5183 (class 0 OID 0)
-- Dependencies: 225
-- Name: providers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.providers_id_seq OWNED BY public.providers.id;


--
-- TOC entry 234 (class 1259 OID 16559)
-- Name: reviews; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.reviews (
    id integer NOT NULL,
    provider_id integer NOT NULL,
    service_id integer NOT NULL,
    user_id integer,
    customer_name character varying(150) NOT NULL,
    rating integer NOT NULL,
    review text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.reviews OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 16558)
-- Name: reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.reviews_id_seq OWNER TO postgres;

--
-- TOC entry 5184 (class 0 OID 0)
-- Dependencies: 233
-- Name: reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.reviews_id_seq OWNED BY public.reviews.id;


--
-- TOC entry 232 (class 1259 OID 16540)
-- Name: service_portfolio_images; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.service_portfolio_images (
    id integer NOT NULL,
    service_id integer NOT NULL,
    image_url character varying(255) NOT NULL,
    sort_order smallint DEFAULT 0 NOT NULL,
    uploaded_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.service_portfolio_images OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 16539)
-- Name: service_portfolio_images_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.service_portfolio_images_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.service_portfolio_images_id_seq OWNER TO postgres;

--
-- TOC entry 5185 (class 0 OID 0)
-- Dependencies: 231
-- Name: service_portfolio_images_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.service_portfolio_images_id_seq OWNED BY public.service_portfolio_images.id;


--
-- TOC entry 228 (class 1259 OID 16480)
-- Name: services; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.services (
    id integer NOT NULL,
    provider_id integer NOT NULL,
    category_id integer,
    service_name character varying(150) NOT NULL,
    custom_service_title character varying(150),
    service_bio text,
    service_profile_image character varying(255),
    is_item_available boolean NOT NULL,
    service_mode public.service_mode_enum,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.services OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 16479)
-- Name: services_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.services_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.services_id_seq OWNER TO postgres;

--
-- TOC entry 5186 (class 0 OID 0)
-- Dependencies: 227
-- Name: services_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.services_id_seq OWNED BY public.services.id;


--
-- TOC entry 222 (class 1259 OID 16435)
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name character varying(150) NOT NULL,
    phone character varying(15),
    email character varying(150),
    otp character varying(10)
);


ALTER TABLE public.users OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 16434)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- TOC entry 5187 (class 0 OID 0)
-- Dependencies: 221
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 4918 (class 2604 OID 16417)
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);


--
-- TOC entry 4930 (class 2604 OID 16509)
-- Name: enquiries id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enquiries ALTER COLUMN id SET DEFAULT nextval('public.enquiries_id_seq'::regclass);


--
-- TOC entry 4942 (class 2604 OID 16616)
-- Name: favorites id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorites ALTER COLUMN id SET DEFAULT nextval('public.favorites_id_seq'::regclass);


--
-- TOC entry 4939 (class 2604 OID 16593)
-- Name: offers id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offers ALTER COLUMN id SET DEFAULT nextval('public.offers_id_seq'::regclass);


--
-- TOC entry 4923 (class 2604 OID 16451)
-- Name: otp_tokens id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.otp_tokens ALTER COLUMN id SET DEFAULT nextval('public.otp_tokens_id_seq'::regclass);


--
-- TOC entry 4924 (class 2604 OID 16460)
-- Name: providers id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.providers ALTER COLUMN id SET DEFAULT nextval('public.providers_id_seq'::regclass);


--
-- TOC entry 4937 (class 2604 OID 16562)
-- Name: reviews id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reviews ALTER COLUMN id SET DEFAULT nextval('public.reviews_id_seq'::regclass);


--
-- TOC entry 4934 (class 2604 OID 16543)
-- Name: service_portfolio_images id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.service_portfolio_images ALTER COLUMN id SET DEFAULT nextval('public.service_portfolio_images_id_seq'::regclass);


--
-- TOC entry 4927 (class 2604 OID 16483)
-- Name: services id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.services ALTER COLUMN id SET DEFAULT nextval('public.services_id_seq'::regclass);


--
-- TOC entry 4922 (class 2604 OID 16438)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 5152 (class 0 OID 16414)
-- Dependencies: 220
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.categories (id, name, slug, icon, image_url, description, is_active, created_at, updated_at) FROM stdin;
1	Beauty & Wellness	beauty-wellness	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
2	Mehndi & Bridal	mehndi-bridal	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
3	Tailoring & Fashion	tailoring-fashion	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
4	Food & Catering	food-catering	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
5	Education & Tutoring	education-tutoring	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
6	Yoga & Fitness	yoga-fitness	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
7	Home Services	home-services	\N	\N	\N	t	2026-07-03 14:01:59	2026-07-03 14:01:59
8	Arts & Crafts	arts-&-crafts				t	2026-07-03 14:01:59	2026-08-19 18:41:07
9	Others	others	📌		Other services and categories	t	2026-08-05 13:57:17	2026-08-05 13:57:17
11	Hospitality	hospitality				t	2026-08-18 13:31:16	2026-08-18 13:31:16
12	Test Category	test-category	test-icon	https://example.com/test-category.jpg	Category created to test PostgreSQL migration.	t	2026-08-27 12:23:15.393048	2026-08-27 12:23:15.393048
\.


--
-- TOC entry 5162 (class 0 OID 16506)
-- Dependencies: 230
-- Data for Name: enquiries; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.enquiries (id, provider_id, service_id, user_id, customer_name, customer_phone, message, status, created_at, updated_at) FROM stdin;
13	44	\N	\N	mouli	9573735937	i want deep cleaning service on 27 july 2026	new	2026-07-26 15:25:10	2026-07-26 15:25:10
15	47	\N	\N	nikhitha	9885051123	i need your services	new	2026-07-27 16:44:14	2026-07-27 16:44:14
16	48	\N	\N	moulika	9573735937	i want your services	new	2026-07-27 17:35:05	2026-07-27 17:35:05
17	50	\N	\N	moulika	9573735937	i want an art 	new	2026-07-29 09:44:33	2026-07-29 09:44:33
19	61	\N	\N	moulika	7842569009	great work	new	2026-08-05 14:53:07	2026-08-05 14:53:07
20	65	\N	\N	ashu	3456789098	jdhkasj	new	2026-08-06 14:18:11	2026-08-06 14:18:11
21	64	\N	\N	purna	98898999890	miytd	new	2026-08-07 13:02:17	2026-08-07 13:02:17
22	64	\N	\N	purna	98989898999	esdrtfgyhuiop	new	2026-08-07 13:03:04	2026-08-07 13:03:04
23	64	\N	\N	kalyani	9966735859	i want your services	new	2026-08-09 22:46:42	2026-08-09 22:46:42
24	61	\N	\N	moulika	9573735937	i want your services 	new	2026-08-10 10:15:47	2026-08-10 10:15:47
25	63	\N	\N	mouli	9865467788	i want your services	new	2026-08-10 10:21:13	2026-08-10 10:21:13
26	61	\N	\N	mouli	9885051123	cfgvbhnjm	new	2026-08-10 10:21:57	2026-08-10 10:21:57
27	64	\N	\N	madhurima	7780187588	I need details	new	2026-08-10 17:15:08	2026-08-10 17:15:08
28	64	54	\N	mouli	9885051123	i want your services 	new	2026-08-11 13:06:29	2026-08-11 13:06:29
29	61	51	\N	moulika	9885051123	i want your services 	new	2026-08-11 16:37:12	2026-08-11 16:37:12
30	61	61	\N	purna	9966735599	are u avaiable on 15	new	2026-08-11 16:38:12	2026-08-11 16:38:12
31	44	27	\N	navya	9885011123	i want a service at 6:30 pm tomorrow 	new	2026-08-17 20:08:20	2026-08-17 20:08:20
32	63	65	\N	moulika	3456789098	i want your services 	new	2026-08-26 16:56:39	2026-08-26 16:56:39
33	49	33	20	Test Customer	9876501234	This is a PostgreSQL migration test enquiry.	new	2026-08-27 12:15:00.131144	2026-08-27 12:15:00.131144
\.


--
-- TOC entry 5170 (class 0 OID 16613)
-- Dependencies: 238
-- Data for Name: favorites; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.favorites (id, user_id, service_id, service_name, category_name) FROM stdin;
5	13	30	arts	Arts & Crafts
6	13	35	mehandhi	Mehndi & Bridal
8	13	31	education	Education & Tutoring
11	13	33	harika home services	Home Services
13	20	51	arts	Arts & Crafts
15	21	26	fghjk	Home Services
16	24	28	tution	Education & Tutoring
17	3	55	vghgh	Food & Catering
42	1	54	mouli mehndi	Mehndi & Bridal
73	1	26	fghjk	Home Services
74	1	53	jala mehendi	Mehndi & Bridal
75	21	53	jala mehendi	Mehndi & Bridal
76	21	54	mouli mehndi	Others
77	23	53	jala mehendi	Mehndi & Bridal
78	23	54	mouli mehndi	Mehndi & Bridal
83	7	30	arts	Arts & Crafts
84	7	53	jala mehendi	Mehndi & Bridal
85	7	54	mouli mehndi	Mehndi & Bridal
86	7	62	Beauty by moulika	Beauty & Wellness
89	7	64	padhu home cleaning	Home Services
90	7	26	fghjk	Home Services
92	16	53	jala mehendi	Mehndi & Bridal
93	24	27	Home service	Home Services
94	20	48	ashu yoga	Yoga & Fitness
95	20	33	harika home services	Home Services
\.


--
-- TOC entry 5168 (class 0 OID 16590)
-- Dependencies: 236
-- Data for Name: offers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.offers (id, service_id, offer_name, price_min, price_max, created_at, updated_at) FROM stdin;
1	33	deep cleaning	3000.00	9999.00	2026-07-28 21:57:58	2026-07-28 21:57:58
3	35	arabic	3000.00	4999.00	2026-07-28 22:42:01	2026-07-28 22:42:01
4	36	basics arts	300.00	999.00	2026-07-29 09:36:29	2026-07-29 09:36:29
5	37	deep home cleaning	5000.00	9999.00	2026-07-29 09:38:43	2026-07-29 09:38:43
6	37	normal cleaning	1000.00	5000.00	2026-07-29 09:38:43	2026-07-29 09:38:43
9	34	kids	3000.00	5001.00	2026-07-29 14:10:23	2026-07-29 14:10:23
19	48	yoga	700.00	990.00	2026-08-04 11:34:08	2026-08-04 11:34:08
21	50	bhfj	3000.00	5000.00	2026-08-05 13:32:48	2026-08-05 13:32:48
22	51	basic arts	1000.00	2000.00	2026-08-05 14:52:20	2026-08-05 14:52:20
23	52	aa	11.00	1111.00	2026-08-05 16:43:13	2026-08-05 16:43:13
24	53	aa	100.00	1000.00	2026-08-05 17:21:21	2026-08-05 17:21:21
26	55	hgvh	5000.00	7000.00	2026-08-06 14:08:30	2026-08-06 14:08:30
41	61	kids	300.00	4984.00	2026-08-10 10:16:54	2026-08-10 10:16:54
42	62	Spa	100.00	1000.00	2026-08-10 17:22:24	2026-08-10 17:22:24
43	63	basic	1000.00	5000.00	2026-08-11 12:35:11	2026-08-11 12:35:11
45	54	bridal mehndi	2000.00	5000.00	2026-08-11 14:25:53	2026-08-11 14:25:53
46	64	deep home cleaning	5000.00	10000.00	2026-08-13 13:17:23	2026-08-13 13:17:23
47	65	pickles	300.00	1000.00	2026-08-14 12:36:02	2026-08-14 12:36:02
48	65	sweets	200.00	2000.00	2026-08-14 12:36:02	2026-08-14 12:36:02
49	66	kids	1000.00	2000.00	2026-08-14 17:46:25	2026-08-14 17:46:25
50	67	Craft 1	500.00	700.00	2026-08-17 16:32:14	2026-08-17 16:32:14
51	68	Yoga	500.00	1000.00	2026-08-17 16:48:57	2026-08-17 16:48:57
52	69	ugjh	1000.00	2000.00	2026-08-17 16:55:51	2026-08-17 16:55:51
53	70	yhg	200.00	300.00	2026-08-17 17:15:04	2026-08-17 17:15:04
54	71	jfm	500.00	1000.00	2026-08-18 13:06:11	2026-08-18 13:06:11
55	72	bdjbew	5000.00	10000.00	2026-08-18 18:34:18	2026-08-18 18:34:18
56	73	western	2000.00	5000.00	2026-08-19 13:35:57	2026-08-19 13:35:57
57	74	kids	1000.00	1500.00	2026-08-19 13:56:34	2026-08-19 13:56:34
58	27	normal cleaning	1000.00	1499.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
59	27	deep cleaning	3000.00	4989.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
60	28	kids	500.00	1000.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
61	30	basic arts	1000.00	5000.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
62	31	kids	1000.00	1999.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
63	32	deep cleaning	1000.00	4999.00	2026-08-27 11:31:45.439872	2026-08-27 11:31:45.439872
\.


--
-- TOC entry 5156 (class 0 OID 16448)
-- Dependencies: 224
-- Data for Name: otp_tokens; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.otp_tokens (id, phone, otp) FROM stdin;
\.


--
-- TOC entry 5172 (class 0 OID 16640)
-- Dependencies: 240
-- Data for Name: provider_availability; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.provider_availability (id, provider_id, date, status, created_at) FROM stdin;
\.


--
-- TOC entry 5158 (class 0 OID 16457)
-- Dependencies: 226
-- Data for Name: providers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.providers (id, full_name, phone, email, city, pin_code, category_id, bio, service_description, id_type, id_document_url, status, rejection_reason, is_available, is_phone_verified, avg_rating, ratings_count, completed_enquiries_count, profile_image, created_at, updated_at, deletion_requested_at, permanent_delete_at) FROM stdin;
43	akshi	9887657541	\N	hmk	505102	7	fghjkertyui	fghjk	Aadhaar	http://127.0.0.1:8000/static/uploads/c41da6265b464a378a0bef575a8da278.pdf	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/0c5ee6a66ffa4ef5865d3b42348d6c0c.jpg	2026-07-25 18:09:59	2026-08-04 11:31:30	\N	\N
44	sanju	8142241964	sanju@gmail.com	khmm	506101	7	keep neat	Home service	Aadhaar	http://127.0.0.1:8000/static/uploads/8fa645b329b04714b34c15effbdf5a46.pdf	approved	\N	f	f	5.0	1	0	http://127.0.0.1:8000/static/uploads/d2621033582640c0a51fe7ddffdd86fd.jpg	2026-07-26 15:19:28	2026-08-18 15:12:26	\N	\N
46	bhavani	9885956227	\N	wgl	506101	8	arts and crafts	arts and crafts	Aadhaar	http://127.0.0.1:8000/static/uploads/613b683fb5b34e14a1384b290c295deb.pdf	rejected	dsfghjkl	t	f	5.0	2	0	http://127.0.0.1:8000/static/uploads/d5d144b4301b4b42814c106b50257382.jpg	2026-07-27 15:20:10	2026-08-14 10:41:03	\N	\N
47	navya	9885432101	\N	mahabubabd	506101	5	fghjkb n	fghjkb n	Aadhaar	http://127.0.0.1:8000/static/uploads/c0d8ec1e97d140479728b96a2ccef539.pdf	rejected	Rejected by Admin	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/c6f4fe3f9f0a4d929541fa9987352f71.png	2026-07-27 16:41:54	2026-08-04 11:39:44	\N	\N
48	bhavya	9381530378	\N	wgl	506101	7	thbsjmn	thbsjmn	Aadhaar	http://127.0.0.1:8000/static/uploads/af76b212c2344c218997231eb8bf0770.pdf	rejected	Rejected by Admin	t	f	3.0	2	0	http://127.0.0.1:8000/static/uploads/631ab0638dc3462caeba0f4f82dde97b.jpg	2026-07-27 17:33:53	2026-08-05 13:46:55	\N	\N
50	sneha	9392749806	\N	JAMANDLAPALLE	506101	8	sdfghjk	sdfghjk	Aadhaar	http://127.0.0.1:8000/static/uploads/c804da23abbe4ef1879cbf54b1731aec.pdf	approved	\N	t	f	5.0	1	0	http://127.0.0.1:8000/static/uploads/a7283988b6d047008328f1fe6f85ab9c.jpg	2026-07-29 09:36:29	2026-08-18 11:44:22	\N	\N
59	ashu	9014502102	\N	JAMANDLAPALLE	506101	6	dfghjk	dfghjk	PAN Card	http://127.0.0.1:8000/static/uploads/39c08eeb24934616ac9ae69319f67718.pdf	rejected	dwef	t	f	5.0	3	0	http://127.0.0.1:8000/static/uploads/183eafb77cfc4b5f840fac2c269ba258.jpg	2026-08-04 11:34:07	2026-08-18 14:39:12	\N	\N
61	purna	7842569007	\N	Karimnagar	505001	8	arts 	arts 	Aadhaar	http://127.0.0.1:8000/static/uploads/471d7afc2a0341a3b629464556bd08a9.pdf	approved	\N	t	f	4.7	3	0	http://127.0.0.1:8000/static/uploads/cff6543843744d84b7fdba351102eff2.jpg	2026-08-05 14:52:20	2026-08-14 15:11:15	2026-08-14 09:41:15	2026-09-13 09:41:15
62	MOULIKA BODLA	9573735937	\N	mhbd	506101	1	wertyuio	wertyuio	Aadhaar	http://127.0.0.1:8000/static/uploads/45e7d81a1fc243aa92a6cf430ebbbf34.jpg	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/fbdc8334f5ba43ea8e2972f0445e71c2.jpg	2026-08-05 16:43:13	2026-08-10 16:14:45	\N	\N
63	jala	9866079000	\N	Mahabubabad	506101	2	professional mehendi	professional mehendi	Aadhaar	http://127.0.0.1:8000/static/uploads/a913690f97484a8b89311769a8c7fa48.pdf	approved	\N	t	f	5.0	1	0	http://127.0.0.1:8000/static/uploads/47961dceadbd4d1bb5c3d9c717cdc4bd.jpg	2026-08-05 17:21:21	2026-08-18 13:09:31	\N	\N
64	MOULIKA BODLA	9573735936	\N	Mahabubabad	506101	2	mehndi	mehndi	Aadhaar	http://127.0.0.1:8000/static/uploads/a5cf19e344284d5f8cbd66d3b276f395.pdf	approved	\N	t	f	5.0	1	0	http://127.0.0.1:8000/static/uploads/1615d371a7944f49bd36d447c1482633.jpg	2026-08-06 12:19:18	2026-08-17 13:17:35	\N	\N
65	gbfgh	9705502299	\N	Knr	505001	4	hjgjh	hjgjh	Aadhaar	http://127.0.0.1:8000/static/uploads/e4bb58e60e6b468fb76c7efb4a2ca09b.jpeg	approved	\N	t	f	5.0	1	0	http://127.0.0.1:8000/static/uploads/bd364a02dde34e71858e31dc0f071db5.png	2026-08-06 14:08:30	2026-08-06 14:18:32	\N	\N
68	MOULIKA BODLA	8686178500	\N	mhbd	500072	1	beauty services	beauty services	Aadhaar	http://127.0.0.1:8000/static/uploads/91b0f683d7ef4654b72649fc4b61cb87.pdf	rejected	i dont now	t	f	5.0	2	0	http://127.0.0.1:8000/static/uploads/4eec4772738c4c6bb8dffd31c9142f74.jpg	2026-08-10 17:22:24	2026-08-14 16:04:38	\N	\N
69	padhu	9052554196	\N	delhi	110001	7	proffesional home cleaning 	proffesional home cleaning 	Aadhaar	http://127.0.0.1:8000/static/uploads/e498b41e63014b829806311f20c31896.pdf	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/e6b74b06d39d4d1d947604a399a12f2b.jpg	2026-08-13 13:17:23	2026-08-18 13:09:24	\N	\N
70	Moulika	9885011234	\N	Mahabubabad	506101	\N	dxfcgvbhjn	dxfcgvbhjn	Aadhaar	http://127.0.0.1:8000/static/uploads/d425c7a3a7e14de7a37e9febe7b7336a.pdf	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/681375e136204e52815108fe6e2ac92f.jpg	2026-08-14 17:46:25	2026-08-19 18:51:50	\N	\N
71	Vijaya	9705501188	\N	Mahabubabad	506101	8	Crafts made by hands 	Crafts made by hands 	Aadhaar	http://127.0.0.1:8000/static/uploads/05e1d32110eb4ce0be5769566058319b.png	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/f9da5799b4b64e2a87488c0e65d1aa0b.jpg	2026-08-17 16:32:14	2026-08-17 16:32:14	\N	\N
72	Vennela	9014502100	\N	Hyd	502032	6	Yoga 	Yoga 	PAN Card	http://127.0.0.1:8000/static/uploads/b4546938948a4029a7bf77df1092bab1.png	pending	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/446200b430d441df9da89d291f916975.png	2026-08-17 16:48:57	2026-08-17 16:52:07	\N	\N
73	Mittu	8996703578	\N	Warangal	505001	7	ujhfkj	ujhfkj	Voter ID	http://127.0.0.1:8000/static/uploads/05e97be33b934998bcbb7ad2cb26bfa4.jpg	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/d2cbdbc56be74009babc3cfcf4e36e56.png	2026-08-17 16:55:51	2026-08-17 16:55:51	\N	\N
74	Dunnu	9014520202	\N	Warangal	505001	2	hjfbvjh	hjfbvjh	PAN Card	http://127.0.0.1:8000/static/uploads/b64be2cc9e894c59a769436bb095f90d.png	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/28f6beff513747f1b3561a57fc289ca6.jpg	2026-08-17 17:15:04	2026-08-17 17:15:04	\N	\N
75	rithu	9014590145	\N	fghn	605600	5	hfj	hfj	Aadhaar	http://127.0.0.1:8000/static/uploads/1382ac3b8991466793c5ae4a2b88d14e.png	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/ae544ddd80484b23b07365b72b693a73.jpg	2026-08-18 13:06:11	2026-08-18 13:07:20	\N	\N
76	MOULIKA BODLA	\N	bodlamoulika@gmail.com	Mahabubabad	506101	3	ersrdtfyguijkl	ersrdtfyguijkl	Aadhaar	http://127.0.0.1:8000/static/uploads/3c12cec9f3b1486d8b8b53ee9ef53332.png	pending	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/257accc8fe024b218d0a875620efbc54.png	2026-08-18 18:34:18	2026-08-18 18:34:18	\N	\N
77	ashu	\N	ashwitha3355@gmail.com	Mahabubabad	506101	4	ertyuik	ertyuik	Aadhaar	http://127.0.0.1:8000/static/uploads/a2f6c02f25b14ef6b4c9018e4f044ff7.jpg	rejected	vbnm	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/329e9cb2e9eb4567ba8bee9d8d384c1c.jpg	2026-08-19 13:35:57	2026-08-19 17:20:51	\N	\N
78	ashwitha	9014501031	bolluashwitha@gmail.com	Mahabubabad	506101	2	ddfghjkl	ddfghjkl	Aadhaar	http://127.0.0.1:8000/static/uploads/45007d7e801b4067bb51fff627f3d07b.pdf	approved	\N	t	f	0.0	0	0	http://127.0.0.1:8000/static/uploads/7265e1af5c4847b5964ffa1ad2aa1c53.jpg	2026-08-19 13:56:34	2026-08-19 15:25:45	\N	\N
79	Postgres Provider Test	9012345678	provider.pgtest@example.com	Hyderabad	500001	1	Test provider for PostgreSQL migration	Provides test services for migration validation	Aadhaar	https://example.com/id-test.pdf	pending	\N	t	f	0.0	0	0	https://example.com/profile-test.jpg	2026-08-27 11:48:51.564633	2026-08-27 11:48:51.564633	\N	\N
49	harika	7396926188	\N	Mahabubabad	506101	7	xdcfgvbhnjkm	xdcfgvbhnjkm	Aadhaar	http://127.0.0.1:8000/static/uploads/bc710b26c3054a74b8d7be492c837c95.pdf	rejected	no proper details	t	f	5.0	4	0	http://127.0.0.1:8000/static/uploads/242adf0f1c5d4699abf0919e71f40093.jpg	2026-07-28 21:57:58	2026-08-27 12:20:46.582693	\N	\N
\.


--
-- TOC entry 5166 (class 0 OID 16559)
-- Dependencies: 234
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.reviews (id, provider_id, service_id, user_id, customer_name, rating, review, created_at) FROM stdin;
1	49	34	\N	mouli	5	good teaching	2026-07-28 23:32:30+05:30
2	49	33	\N	ashu	5	very good service	2026-07-28 23:38:49+05:30
3	48	32	\N	moulika	5	neat	2026-07-28 23:43:35+05:30
4	49	35	\N	ashwitha	5	xdcfgvbhjnkm	2026-07-28 23:49:04+05:30
5	48	32	\N	pandu	1	fdghjkl	2026-07-28 23:49:44+05:30
6	46	30	\N	modi	5	dfghjkl	2026-07-28 23:53:56+05:30
7	50	37	\N	kavya	5	very good work	2026-07-29 09:39:44+05:30
11	46	30	7	moulika	5	sdfghjkl	2026-08-05 12:56:21+05:30
12	61	51	\N	moulika	5	very good	2026-08-05 14:53:45+05:30
13	61	51	20	ashu	5	its good	2026-08-05 16:25:01+05:30
14	61	51	21	tejashwini	4	very nice	2026-08-05 17:16:50+05:30
15	65	55	\N	mouli	5	very good	2026-08-06 14:18:32+05:30
16	64	54	\N	mouli	5	fghjk	2026-08-09 22:44:39+05:30
17	63	53	\N	moulika	5	greate services	2026-08-10 16:28:28+05:30
18	68	62	\N	moulika	5	i like your service	2026-08-12 14:50:10+05:30
19	68	62	\N	purna	5	wow	2026-08-12 15:03:48+05:30
20	44	27	7	hdfmh	5	dbvhjbjh	2026-08-14 16:38:35+05:30
21	59	48	\N	yhghj	5	hbjuh	2026-08-14 19:28:27+05:30
22	59	48	\N	hgj	5	gjm	2026-08-14 19:28:40+05:30
23	59	48	\N	hbn	5	jkn	2026-08-14 19:28:52+05:30
24	49	33	20	Test Customer	5	Very good service. PostgreSQL migration test review.	2026-08-27 12:20:46.582693+05:30
\.


--
-- TOC entry 5164 (class 0 OID 16540)
-- Dependencies: 232
-- Data for Name: service_portfolio_images; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.service_portfolio_images (id, service_id, image_url, sort_order, uploaded_at) FROM stdin;
61	26	http://127.0.0.1:8000/static/uploads/6ee706c95f624c28b24f9945c1d54c60.jpg	0	2026-07-25 18:09:59
62	26	http://127.0.0.1:8000/static/uploads/1d89505f85da4651b4c525d91412ea75.webp	1	2026-07-25 18:09:59
63	27	http://127.0.0.1:8000/static/uploads/ebc768f1012a4d38bd5b02888e8a8f7f.jpg	0	2026-07-26 15:19:28
64	27	http://127.0.0.1:8000/static/uploads/e83a5dc7fc9b4a73a682ab3e2ef44126.webp	1	2026-07-26 15:19:28
65	28	http://127.0.0.1:8000/static/uploads/434ae9515865424c85592c0fb4ee2dd5.png	1	2026-07-26 15:27:56
66	28	http://127.0.0.1:8000/static/uploads/98dd1845f5ff40b8a86d09142596474f.jpg	0	2026-07-26 15:27:56
67	28	http://127.0.0.1:8000/static/uploads/25ae8b00a98e42e794d9c9e4f02e4df2.png	2	2026-07-26 15:27:56
71	30	http://127.0.0.1:8000/static/uploads/2198a9b51ed04043a4f59cc385827dd5.jpg	1	2026-07-27 15:20:10
72	30	http://127.0.0.1:8000/static/uploads/f0ee803ae417469f84bbc98641d7a101.jpg	0	2026-07-27 15:20:10
73	30	http://127.0.0.1:8000/static/uploads/d8177fde5e5b4ba3b9e9e7687cd8ea0c.jpg	2	2026-07-27 15:20:10
74	31	http://127.0.0.1:8000/static/uploads/99c532725a8d40968fd64ab6ff5a1426.jpg	1	2026-07-27 16:41:55
75	31	http://127.0.0.1:8000/static/uploads/82fdc573404b4eebae98738d877e47de.png	2	2026-07-27 16:41:55
76	31	http://127.0.0.1:8000/static/uploads/db39ba08c7a54772a19f048fe78c5a05.jpg	0	2026-07-27 16:41:55
77	32	http://127.0.0.1:8000/static/uploads/5d9744df8a3843dfb90fc10875c37512.jpg	0	2026-07-27 17:33:53
78	32	http://127.0.0.1:8000/static/uploads/5274e1ad47ce41a08aae128a56252399.webp	1	2026-07-27 17:33:53
79	33	http://127.0.0.1:8000/static/uploads/ebdcd4d55b5142498d506d7cbd1f04ac.jpg	0	2026-07-28 21:57:58
80	33	http://127.0.0.1:8000/static/uploads/b5e0095623494e1cb34398cf663e8099.webp	1	2026-07-28 21:57:58
81	34	http://127.0.0.1:8000/static/uploads/8833965810824f54afab1135de81fe00.jpg	0	2026-07-28 22:09:44
82	34	http://127.0.0.1:8000/static/uploads/ec2c6faa4a3343e9b80e041a9b990c96.png	3	2026-07-28 22:09:44
83	34	http://127.0.0.1:8000/static/uploads/287bc2ba6397402189c01fc5e4502617.jpg	1	2026-07-28 22:09:44
84	34	http://127.0.0.1:8000/static/uploads/da14fe40e6e7476db3eddcc9d2d687f2.jpg	2	2026-07-28 22:09:44
85	34	http://127.0.0.1:8000/static/uploads/351ec608ba824b579d93cbfe5648ac0a.png	4	2026-07-28 22:09:44
86	35	http://127.0.0.1:8000/static/uploads/a8cc5822ae80435aba4894e1061ee1ad.png	0	2026-07-28 22:42:01
87	36	http://127.0.0.1:8000/static/uploads/bde599fff09e4fc6b6a61dc761d459ec.jpg	2	2026-07-29 09:36:29
88	36	http://127.0.0.1:8000/static/uploads/b106b96e41574731b7665b49ea74e9dd.jpg	0	2026-07-29 09:36:29
89	36	http://127.0.0.1:8000/static/uploads/b9e203cb225142428fe55618a6c44075.jpg	1	2026-07-29 09:36:29
90	37	http://127.0.0.1:8000/static/uploads/8c2d7ba792484670a06fedf5d1ce7eaf.jpg	0	2026-07-29 09:38:43
91	37	http://127.0.0.1:8000/static/uploads/83156386565d4a21a02bda8002b3d387.webp	1	2026-07-29 09:38:43
111	48	http://127.0.0.1:8000/static/uploads/737ff4faa3e84caa96295c2a7e9dadad.jpg	0	2026-08-04 11:34:08
114	50	http://127.0.0.1:8000/static/uploads/92f769a9df0c4cd487b05ad36ebdd657.jpg	0	2026-08-05 13:32:48
115	50	http://127.0.0.1:8000/static/uploads/63840d7956344181a9658ad80ad69bdf.jpg	1	2026-08-05 13:32:48
116	51	http://127.0.0.1:8000/static/uploads/935f187c76d146b2b791fc662364e7d6.jpg	0	2026-08-05 14:52:20
117	51	http://127.0.0.1:8000/static/uploads/fe1dc8d48fb64ab2a3787934fe175a04.jpg	1	2026-08-05 14:52:20
118	51	http://127.0.0.1:8000/static/uploads/910a3860b69b4d94aba3ea0acf43bdf5.jpg	2	2026-08-05 14:52:20
119	52	http://127.0.0.1:8000/static/uploads/ffd1e650bf504e5d88a717119421b11b.jpg	0	2026-08-05 16:43:13
120	53	http://127.0.0.1:8000/static/uploads/3b10de38f47648879a517e5b0bdc4a3d.jpg	0	2026-08-05 17:21:21
121	53	http://127.0.0.1:8000/static/uploads/e155e8b40bbf444dbc9624f32f781592.jpg	1	2026-08-05 17:21:21
122	54	http://127.0.0.1:8000/static/uploads/5d99ca7fb6864344b4905c14ff672930.jpg	0	2026-08-06 12:19:18
123	54	http://127.0.0.1:8000/static/uploads/d6ca063b04ca4a88a308b2b9ff02d7bf.jpg	1	2026-08-06 12:19:18
124	54	http://127.0.0.1:8000/static/uploads/fec47473a9444448a06aea08c4c991c6.jpg	2	2026-08-06 12:19:18
125	55	http://127.0.0.1:8000/static/uploads/ad87f1dc398c4bfe98a47b19e9ce366b.jpeg	0	2026-08-06 14:08:30
133	61	http://127.0.0.1:8000/static/uploads/339e82f2f3ce42f2ae16eef24a75ab41.jpg	0	2026-08-10 10:16:54
134	62	http://127.0.0.1:8000/static/uploads/f94e301620884d7ab162afd7e0612f9f.jpg	0	2026-08-10 17:22:24
135	63	http://127.0.0.1:8000/static/uploads/829753aff6fd4acfba5f11998b6fe4c6.jpg	0	2026-08-11 12:35:11
136	64	http://127.0.0.1:8000/static/uploads/99c08e2b5ed946d2b84e744afdfa038f.jpg	0	2026-08-13 13:17:23
137	64	http://127.0.0.1:8000/static/uploads/b100f5487aa1419a88c49960770ed494.webp	1	2026-08-13 13:17:23
138	65	http://127.0.0.1:8000/static/uploads/f0f6d34d9b5245298ac2f2d2e20a1385.jpg	0	2026-08-14 12:36:02
139	65	http://127.0.0.1:8000/static/uploads/e18e2056f1054378a20c7575279cf14b.jpg	1	2026-08-14 12:36:02
140	65	http://127.0.0.1:8000/static/uploads/09e286787ec4410cb48811efeb567caf.jpg	2	2026-08-14 12:36:02
141	66	http://127.0.0.1:8000/static/uploads/0634c9cc83034878968d09d58c0b3157.jpg	0	2026-08-14 17:46:25
142	67	http://127.0.0.1:8000/static/uploads/a0c2a38526394d7b99a7bcd594ef3677.jpg	0	2026-08-17 16:32:14
143	68	http://127.0.0.1:8000/static/uploads/8f2c02f879e64a5a93766d330e801d70.jpg	0	2026-08-17 16:48:57
144	69	http://127.0.0.1:8000/static/uploads/75fdce65d8314fab9258337747d7e2b4.jpg	0	2026-08-17 16:55:51
145	70	http://127.0.0.1:8000/static/uploads/daa47f2a8be54bf09c06b14868e4a673.png	0	2026-08-17 17:15:04
146	71	http://127.0.0.1:8000/static/uploads/9b63f4f3088345fc84e77012a2715ea5.png	0	2026-08-18 13:06:11
147	72	http://127.0.0.1:8000/static/uploads/3254382e503944b19c6b97e56478dcfb.png	0	2026-08-18 18:34:18
148	73	http://127.0.0.1:8000/static/uploads/847be458ef434a139742f4ba276cd9f3.jpg	0	2026-08-19 13:35:57
149	73	http://127.0.0.1:8000/static/uploads/46fc8153be4149afbf196c2cad7527d3.jpg	1	2026-08-19 13:35:57
150	73	http://127.0.0.1:8000/static/uploads/b6ac0ea089a940bb88a19d5e0ea765be.jpg	2	2026-08-19 13:35:57
151	74	http://127.0.0.1:8000/static/uploads/07ed2910ec3a4c6ba24c8bfab85b4bb6.jpg	0	2026-08-19 13:56:34
152	74	http://127.0.0.1:8000/static/uploads/dcb6fd154b7940a8a3752ce3e4ff748a.jpg	1	2026-08-19 13:56:34
\.


--
-- TOC entry 5160 (class 0 OID 16480)
-- Dependencies: 228
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.services (id, provider_id, category_id, service_name, custom_service_title, service_bio, service_profile_image, is_item_available, service_mode, created_at, updated_at) FROM stdin;
26	43	7	Home Services	fghjk	fghjkertyui	http://127.0.0.1:8000/static/uploads/0c5ee6a66ffa4ef5865d3b42348d6c0c.jpg	t	\N	2026-07-25 18:09:59	2026-07-25 18:09:59
27	44	7	Home Services	Home service	keep neat	http://127.0.0.1:8000/static/uploads/d2621033582640c0a51fe7ddffdd86fd.jpg	f	\N	2026-07-26 15:19:28	2026-08-18 10:44:33
28	44	5	Education & Tutoring	tution	Education is divine	http://127.0.0.1:8000/static/uploads/62744d613fce4dff83f5027d590b5820.png	f	\N	2026-07-26 15:27:56	2026-08-18 10:45:08
30	46	8	Arts & Crafts	arts	arts and crafts	http://127.0.0.1:8000/static/uploads/d5d144b4301b4b42814c106b50257382.jpg	t	\N	2026-07-27 15:20:10	2026-07-27 15:20:10
31	47	5	Education & Tutoring	education	fghjkb n	http://127.0.0.1:8000/static/uploads/c6f4fe3f9f0a4d929541fa9987352f71.png	t	\N	2026-07-27 16:41:54	2026-07-27 16:41:54
32	48	7	Home Services	bhavya home services	thbsjmn	http://127.0.0.1:8000/static/uploads/631ab0638dc3462caeba0f4f82dde97b.jpg	t	\N	2026-07-27 17:33:53	2026-08-05 13:47:49
33	49	7	Home Services	harika home services	xdcfgvbhnjkm	http://127.0.0.1:8000/static/uploads/242adf0f1c5d4699abf0919e71f40093.jpg	t	\N	2026-07-28 21:57:58	2026-08-02 12:44:51
34	49	5	Education & Tutoring	krishna education	dxfghjk	http://127.0.0.1:8000/static/uploads/619233886ac04df2bf0fad6b882748f2.jpg	t	\N	2026-07-28 22:09:44	2026-08-02 12:44:51
35	49	2	Mehndi & Bridal	mehandhi	sdfghjk	http://127.0.0.1:8000/static/uploads/aa577f8d936247b99f65e6bbae9f506e.jpg	t	\N	2026-07-28 22:42:01	2026-08-02 12:44:51
36	50	8	Arts & Crafts	crafts and arts	sdfghjk	http://127.0.0.1:8000/static/uploads/a7283988b6d047008328f1fe6f85ab9c.jpg	t	\N	2026-07-29 09:36:29	2026-07-29 09:36:29
37	50	\N	House Cleaning	sneha home cleaning	dfghjk	http://127.0.0.1:8000/static/uploads/f2dc815957cc4f3899fb7d2373406886.jpg	t	\N	2026-07-29 09:38:43	2026-07-29 09:38:43
48	59	6	ashu yoga	ashu yoga	dfghjk	http://127.0.0.1:8000/static/uploads/183eafb77cfc4b5f840fac2c269ba258.jpg	t	\N	2026-08-04 11:34:08	2026-08-18 12:24:45
50	48	1	Beauty & Wellness	dfghjk	rt67y8ui	http://127.0.0.1:8000/static/uploads/7542c9cf15b54024994728ced8b703e4.jpg	f	\N	2026-08-05 13:32:48	2026-08-05 13:48:13
51	61	8	arts 	arts 	arts 	http://127.0.0.1:8000/static/uploads/cff6543843744d84b7fdba351102eff2.jpg	t	\N	2026-08-05 14:52:20	2026-08-14 15:11:06
52	62	1	fghjk	fghjk	wertyuio	http://127.0.0.1:8000/static/uploads/fbdc8334f5ba43ea8e2972f0445e71c2.jpg	t	\N	2026-08-05 16:43:13	2026-08-10 16:14:51
53	63	2	jala mehendi	jala mehendi	professional mehendi	http://127.0.0.1:8000/static/uploads/47961dceadbd4d1bb5c3d9c717cdc4bd.jpg	t	\N	2026-08-05 17:21:21	2026-08-17 14:14:00
54	64	2	Mehndi & Bridal	mouli mehndi	mehndi	http://127.0.0.1:8000/static/uploads/1615d371a7944f49bd36d447c1482633.jpg	t	\N	2026-08-06 12:19:18	2026-08-11 14:25:53
55	65	4	vghgh	vghgh	hjgjh	http://127.0.0.1:8000/static/uploads/bd364a02dde34e71858e31dc0f071db5.png	t	\N	2026-08-06 14:08:30	2026-08-06 14:08:30
61	61	3	Tailoring & Fashion	jala tailoring	hdfwhdj	http://127.0.0.1:8000/static/uploads/0f13a0f24d624c4980636ab729890a94.jpg	t	\N	2026-08-10 10:16:54	2026-08-14 15:11:08
62	68	1	Beauty by moulika	Beauty by moulika	beauty services	http://127.0.0.1:8000/static/uploads/4eec4772738c4c6bb8dffd31c9142f74.jpg	t	\N	2026-08-10 17:22:24	2026-08-12 18:43:04
63	64	6	Yoga & Fitness	moulika yoga	stay fit	http://127.0.0.1:8000/static/uploads/66e745835b6643758c67e552ecf7155f.jpg	t	\N	2026-08-11 12:35:11	2026-08-11 13:38:09
64	69	7	padhu home cleaning	padhu home cleaning	proffesional home cleaning 	http://127.0.0.1:8000/static/uploads/e6b74b06d39d4d1d947604a399a12f2b.jpg	t	\N	2026-08-13 13:17:23	2026-08-13 15:55:31
65	63	4	Food & Catering	priya home foods	hygiene and tasty home made food	http://127.0.0.1:8000/static/uploads/3a0d109ed9b84ed487a2e0c68fda1485.jpg	t	\N	2026-08-14 12:36:02	2026-08-14 12:36:02
66	70	\N	dance	dance	dxfcgvbhjn	http://127.0.0.1:8000/static/uploads/681375e136204e52815108fe6e2ac92f.jpg	t	\N	2026-08-14 17:46:25	2026-08-19 18:51:50
67	71	8	Crafts	Crafts	Crafts made by hands 	http://127.0.0.1:8000/static/uploads/f9da5799b4b64e2a87488c0e65d1aa0b.jpg	t	\N	2026-08-17 16:32:14	2026-08-17 16:32:14
68	72	6	Yoga	Yoga	Yoga 	http://127.0.0.1:8000/static/uploads/446200b430d441df9da89d291f916975.png	t	\N	2026-08-17 16:48:57	2026-08-17 16:48:57
69	73	7	ihdfj	ihdfj	ujhfkj	http://127.0.0.1:8000/static/uploads/d2cbdbc56be74009babc3cfcf4e36e56.png	t	\N	2026-08-17 16:55:51	2026-08-17 16:55:51
70	74	2	dhbjhmd	dhbjhmd	hjfbvjh	http://127.0.0.1:8000/static/uploads/28f6beff513747f1b3561a57fc289ca6.jpg	t	\N	2026-08-17 17:15:04	2026-08-17 17:15:04
71	75	5	hgfj	hgfj	hfj	http://127.0.0.1:8000/static/uploads/ae544ddd80484b23b07365b72b693a73.jpg	t	\N	2026-08-18 13:06:11	2026-08-18 13:06:11
72	76	3	Tailoring & Fashion	fghjk	ersrdtfyguijkl	http://127.0.0.1:8000/static/uploads/257accc8fe024b218d0a875620efbc54.png	t	\N	2026-08-18 18:34:18	2026-08-18 18:34:18
73	77	4	Food & Catering	vbnm	ertyuik	http://127.0.0.1:8000/static/uploads/329e9cb2e9eb4567ba8bee9d8d384c1c.jpg	t	\N	2026-08-19 13:35:57	2026-08-19 13:35:57
74	78	2	Mehndi & Bridal	fghjk	ddfghjkl	http://127.0.0.1:8000/static/uploads/7265e1af5c4847b5964ffa1ad2aa1c53.jpg	t	\N	2026-08-19 13:56:34	2026-08-19 13:56:34
75	43	1	Test Cleaning Service	PostgreSQL Migration Test Service	Test service created after PostgreSQL migration	https://example.com/service-test.jpg	t	home_visit	2026-08-27 11:53:12.704217	2026-08-27 11:53:12.704217
\.


--
-- TOC entry 5154 (class 0 OID 16435)
-- Dependencies: 222
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, full_name, phone, email, otp) FROM stdin;
1	Modi	9885051123	\N	123456
2	Rahul Sharma	9876543211	\N	654321
3	Ananya Reddy	9123456789	\N	123456
7	Moulika	9876543210	\N	123456
8	MOULIKA BODLA	9573735936	\N	123456
12	Moulika	987777777	\N	123456
13	ruman	9888787858	\N	123456
14	MOULIKA BODLA	9573735937	\N	123456
16	bhavani	9966735859	\N	123456
17	sneha	8142241964	\N	123456
18	sneha	8142241965	\N	123456
19	bodlamouli	9876543456	\N	123456
20	purna	7842569000	\N	123456
21	tejashwini	9866079007	\N	123456
22	tejashwini	7866079007	\N	123456
23	moulika	9885051111	\N	123456
24	ashu	9014502101	ashu@gmail.com	123456
25	purna	\N	jalapurna9@gmail.com	
26	ruman	9876543455	rumanrummu8520@gmail.com	
27	Postgres Test	9345678901	postgres.test2@example.com	
\.


--
-- TOC entry 5188 (class 0 OID 0)
-- Dependencies: 219
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.categories_id_seq', 12, true);


--
-- TOC entry 5189 (class 0 OID 0)
-- Dependencies: 229
-- Name: enquiries_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.enquiries_id_seq', 33, true);


--
-- TOC entry 5190 (class 0 OID 0)
-- Dependencies: 237
-- Name: favorites_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.favorites_id_seq', 95, true);


--
-- TOC entry 5191 (class 0 OID 0)
-- Dependencies: 235
-- Name: offers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.offers_id_seq', 63, true);


--
-- TOC entry 5192 (class 0 OID 0)
-- Dependencies: 223
-- Name: otp_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.otp_tokens_id_seq', 1, true);


--
-- TOC entry 5193 (class 0 OID 0)
-- Dependencies: 239
-- Name: provider_availability_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.provider_availability_id_seq', 1, true);


--
-- TOC entry 5194 (class 0 OID 0)
-- Dependencies: 225
-- Name: providers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.providers_id_seq', 79, true);


--
-- TOC entry 5195 (class 0 OID 0)
-- Dependencies: 233
-- Name: reviews_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.reviews_id_seq', 24, true);


--
-- TOC entry 5196 (class 0 OID 0)
-- Dependencies: 231
-- Name: service_portfolio_images_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.service_portfolio_images_id_seq', 152, true);


--
-- TOC entry 5197 (class 0 OID 0)
-- Dependencies: 227
-- Name: services_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.services_id_seq', 75, true);


--
-- TOC entry 5198 (class 0 OID 0)
-- Dependencies: 221
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 27, true);


--
-- TOC entry 4946 (class 2606 OID 16430)
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- TOC entry 4948 (class 2606 OID 16428)
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- TOC entry 4950 (class 2606 OID 16432)
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);


--
-- TOC entry 4971 (class 2606 OID 16522)
-- Name: enquiries enquiries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enquiries
    ADD CONSTRAINT enquiries_pkey PRIMARY KEY (id);


--
-- TOC entry 4987 (class 2606 OID 16621)
-- Name: favorites favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_pkey PRIMARY KEY (id);


--
-- TOC entry 4985 (class 2606 OID 16604)
-- Name: offers offers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_pkey PRIMARY KEY (id);


--
-- TOC entry 4960 (class 2606 OID 16454)
-- Name: otp_tokens otp_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.otp_tokens
    ADD CONSTRAINT otp_tokens_pkey PRIMARY KEY (id);


--
-- TOC entry 4990 (class 2606 OID 16651)
-- Name: provider_availability provider_availability_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.provider_availability
    ADD CONSTRAINT provider_availability_pkey PRIMARY KEY (id);


--
-- TOC entry 4964 (class 2606 OID 16471)
-- Name: providers providers_phone_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.providers
    ADD CONSTRAINT providers_phone_key UNIQUE (phone);


--
-- TOC entry 4966 (class 2606 OID 16469)
-- Name: providers providers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.providers
    ADD CONSTRAINT providers_pkey PRIMARY KEY (id);


--
-- TOC entry 4981 (class 2606 OID 16574)
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);


--
-- TOC entry 4975 (class 2606 OID 16551)
-- Name: service_portfolio_images service_portfolio_images_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.service_portfolio_images
    ADD CONSTRAINT service_portfolio_images_pkey PRIMARY KEY (id);


--
-- TOC entry 4969 (class 2606 OID 16493)
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- TOC entry 4955 (class 2606 OID 16444)
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- TOC entry 4957 (class 2606 OID 16442)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4951 (class 1259 OID 16433)
-- Name: ix_categories_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_categories_id ON public.categories USING btree (id);


--
-- TOC entry 4972 (class 1259 OID 16538)
-- Name: ix_enquiries_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_enquiries_id ON public.enquiries USING btree (id);


--
-- TOC entry 4988 (class 1259 OID 16632)
-- Name: ix_favorites_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_favorites_id ON public.favorites USING btree (id);


--
-- TOC entry 4982 (class 1259 OID 16610)
-- Name: ix_offers_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_offers_id ON public.offers USING btree (id);


--
-- TOC entry 4983 (class 1259 OID 16611)
-- Name: ix_offers_service_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_offers_service_id ON public.offers USING btree (service_id);


--
-- TOC entry 4958 (class 1259 OID 16455)
-- Name: ix_otp_tokens_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_otp_tokens_id ON public.otp_tokens USING btree (id);


--
-- TOC entry 4961 (class 1259 OID 16478)
-- Name: ix_providers_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_providers_email ON public.providers USING btree (email);


--
-- TOC entry 4962 (class 1259 OID 16477)
-- Name: ix_providers_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_providers_id ON public.providers USING btree (id);


--
-- TOC entry 4976 (class 1259 OID 16585)
-- Name: ix_reviews_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_reviews_id ON public.reviews USING btree (id);


--
-- TOC entry 4977 (class 1259 OID 16586)
-- Name: ix_reviews_provider_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_reviews_provider_id ON public.reviews USING btree (provider_id);


--
-- TOC entry 4978 (class 1259 OID 16588)
-- Name: ix_reviews_service_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_reviews_service_id ON public.reviews USING btree (service_id);


--
-- TOC entry 4979 (class 1259 OID 16587)
-- Name: ix_reviews_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_reviews_user_id ON public.reviews USING btree (user_id);


--
-- TOC entry 4973 (class 1259 OID 16557)
-- Name: ix_service_portfolio_images_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_service_portfolio_images_id ON public.service_portfolio_images USING btree (id);


--
-- TOC entry 4967 (class 1259 OID 16504)
-- Name: ix_services_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_services_id ON public.services USING btree (id);


--
-- TOC entry 4952 (class 1259 OID 16446)
-- Name: ix_users_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_users_email ON public.users USING btree (email);


--
-- TOC entry 4953 (class 1259 OID 16445)
-- Name: ix_users_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_id ON public.users USING btree (id);


--
-- TOC entry 4994 (class 2606 OID 16523)
-- Name: enquiries enquiries_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enquiries
    ADD CONSTRAINT enquiries_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.providers(id);


--
-- TOC entry 4995 (class 2606 OID 16528)
-- Name: enquiries enquiries_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enquiries
    ADD CONSTRAINT enquiries_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id);


--
-- TOC entry 4996 (class 2606 OID 16533)
-- Name: enquiries enquiries_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enquiries
    ADD CONSTRAINT enquiries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- TOC entry 5001 (class 2606 OID 16627)
-- Name: favorites favorites_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE CASCADE;


--
-- TOC entry 5002 (class 2606 OID 16622)
-- Name: favorites favorites_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5003 (class 2606 OID 16652)
-- Name: provider_availability fk_provider_availability_provider; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.provider_availability
    ADD CONSTRAINT fk_provider_availability_provider FOREIGN KEY (provider_id) REFERENCES public.providers(id) ON DELETE CASCADE;


--
-- TOC entry 5000 (class 2606 OID 16605)
-- Name: offers offers_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE CASCADE;


--
-- TOC entry 4991 (class 2606 OID 16472)
-- Name: providers providers_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.providers
    ADD CONSTRAINT providers_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- TOC entry 4998 (class 2606 OID 16575)
-- Name: reviews reviews_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.providers(id) ON DELETE CASCADE;


--
-- TOC entry 4999 (class 2606 OID 16580)
-- Name: reviews reviews_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE CASCADE;


--
-- TOC entry 4997 (class 2606 OID 16552)
-- Name: service_portfolio_images service_portfolio_images_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.service_portfolio_images
    ADD CONSTRAINT service_portfolio_images_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id);


--
-- TOC entry 4992 (class 2606 OID 16499)
-- Name: services services_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- TOC entry 4993 (class 2606 OID 16494)
-- Name: services services_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.providers(id);


-- Completed on 2026-08-27 12:35:25

--
-- PostgreSQL database dump complete
--

\unrestrict QKx80t0eTwZyEZHGlSltfiYGmvgR94c4frGRJhVKI5zZXgN7B9Fqh0DbOnsvXao

