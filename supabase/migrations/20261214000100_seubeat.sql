create schema seubeat;
revoke all on schema seubeat from public,anon,authenticated;
set local search_path=seubeat,pg_catalog;
create table config(mode text primary key check(mode='production'), fee int not null check(fee between 0 and 100));
create table users(id integer generated always as identity primary key,name varchar(36) not null,email text unique not null,pass text not null,role text not null check(role in ('Artista','Produtor','Empresa','Admin')),bio text not null default '',blocked integer not null default 0 check(blocked in (0,1)));
create unique index user_names on users(lower(name));
create table sessions(hash text primary key,uid integer not null references users on delete cascade,expires bigint not null);
create index session_user_id on sessions(uid);
create index session_exp on sessions(expires);
create table products(id integer generated always as identity primary key,owner integer not null references users,name text not null,genre text not null,bpm int not null check(bpm between 1 and 320),key text not null,tags text not null,type text not null check(type in ('Beat','Sample','Loop','Kit')),price int not null check(price between 100 and 100000000),exclusive int not null check(exclusive between 0 and 100000000),preview text not null unique,file text not null unique,ext text not null check(ext in ('wav','mp3','zip')),status text not null check(status in ('Publicado','Oculto','Revisão','Suspenso','Vendido')),rights text not null,unique(id,owner));
create index catalog on products(status,genre,bpm);
create index seller_products on products(owner);
create table library(uid int references users on delete cascade,kind text check(kind in ('favorites','playlist','following')),pid int check(pid>0),primary key(uid,kind,pid),
product_id int generated always as (case when kind<>'following' then pid end) stored references products on delete cascade,
followed_id int generated always as (case when kind='following' then pid end) stored references users on delete cascade);
create table orders(code uuid primary key,batch uuid not null,buyer int not null references users,seller int not null,pid int not null,license text not null check(license in ('Basic','Exclusive')),amount int not null check(amount>0),fee int not null check(fee between 0 and amount),state text not null check(state in ('Pendente','Pago','Cancelado')),created timestamptz not null default now(),terms text not null,foreign key(pid,seller) references products(id,owner),check(buyer<>seller));
create index order_batch on orders(batch);
create index order_buyer on orders(buyer,created desc);
create index order_seller on orders(seller,created desc);
create unique index exclusive_sale on orders(pid) where license='Exclusive' and state<>'Cancelado';
create unique index buyer_license on orders(pid,buyer,license) where state<>'Cancelado';
create table posts(id integer generated always as identity primary key,owner integer not null references users,kind text not null,title varchar(100) not null,body varchar(4000) not null,target integer references users,ref integer,state text not null default 'Aberto' check(state in ('Aberto','Aceita','Recusada','Encerrado')),created timestamptz not null default now());
create index posts_kind on posts(kind,id desc);
create index posts_owner on posts(owner);
create index posts_target on posts(target);
create unique index enrollment on posts(owner,ref) where kind='Inscrição';
create table audit(id bigint generated always as identity primary key,actor int references users,action text not null,ref text,created timestamptz not null default now());
revoke all on all tables in schema seubeat from public,anon,authenticated;
revoke all on all sequences in schema seubeat from public,anon,authenticated;
create role seubeat_api nologin noinherit;
grant usage on schema seubeat to seubeat_api;
grant select,insert on all tables in schema seubeat to seubeat_api;
grant usage on all sequences in schema seubeat to seubeat_api;
grant delete on library,sessions to seubeat_api;
grant update(bio,blocked) on users to seubeat_api;
grant update(status,price,exclusive) on products to seubeat_api;
grant update(state) on orders,posts to seubeat_api;
grant update(fee) on config to seubeat_api;
do $$
declare t text;
begin
foreach t in array array['users','sessions','products','library','orders','posts','audit','config'] loop
execute format('alter table seubeat.%I enable row level security',t);
execute format('create policy backend on seubeat.%I for all to seubeat_api using(true) with check(true)',t);
end loop;
end $$;

