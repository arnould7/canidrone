P="psql -h 127.0.0.1 -p 5544 -U postgres -q"
$P -c "delete from auth.users" -c "truncate rule_reports, admin_log" -c "delete from site_settings" >/dev/null 2>&1
$P <<'S'
insert into auth.users(email,encrypted_password,email_confirmed_at,raw_user_meta_data) values('canidrone@gmail.com','motdepasse1',now(),'{"full_name":"Arnould"}'),('pilote2@example.com','motdepasse1',now(),'{"full_name":"Marie"}'),('sanspseudo@example.com','motdepasse1',now(),'{"full_name":"Zoé"}');
insert into pilots(user_id,handle,display_name,bio,home) select id,'marie_fpv','Marie','Pilote FPV','FR' from auth.users where email like 'pilote2%';
insert into pilots(user_id,handle,display_name) select id,'arnould','Arnould' from auth.users where email like 'canidrone%';
do $$ declare a uuid; m uuid; s uuid; f uuid; i int; begin
 select id into a from auth.users where email like 'canidrone%'; select id into m from auth.users where email like 'pilote2%';
 insert into spots(user_id,author_name,title,description,type,legal,rating,lat,lng,country_iso2,place_name) values (m,'Marie','Cliffs of Moher','Belle vue','coast','check',5,52.97,-9.42,'IE','Clare, Irlande') returning id into s;
 insert into spots(user_id,author_name,title,description,type,legal,rating,lat,lng,country_iso2,place_name) values (m,'Marie','Plage test','x','beach','allowed',3,48.65,-2.0,'FR','Saint-Malo'),(a,'Arnould','Gozo','x','coast','restricted',4,36.05,14.19,'MT','Gozo, Malte');
 insert into comments(spot_id,user_id,author_name,body) values (s,m,'Marie','Très venteux');
 insert into posts(user_id,kind,country,title,body,drone) values (m,'question','JP','Combien de temps ?','Pour le DIPS','DJI Mini 4 Pro');
 insert into posts(user_id,kind,country,title,body,drone,place) values (m,'flight','JP','Mont Fuji','Superbe','DJI Mini 4 Pro','Fuji') returning id into f;
 insert into posts(user_id,kind,country,body,trip_month) values (m,'exp','JP','Aucun contrôle','2026-05-01');
 for i in 1..5 loop insert into posts(user_id,kind,country,title,body,created_at) values (m,'flight','FR','Vol '||i,'x',now()-interval '1 day'); end loop;
 insert into post_reports(post_id,user_id,reason) values (f,a,'test'); insert into reports(spot_id,user_id,reason) values (s,a,'spam');
 insert into rule_reports(iso,page,message) values ('JP','fr/countries/japan.html','Le prix a changé');
 insert into drones(user_id,name,model_id,weight_g,cls) values (a,'DJI Mavic 3 Pro','dji-mavic-3-pro',958,'C2'); insert into certs(user_id,type,number,expires) values (a,'EU A1/A3','FRA-1','2027-01-20'); insert into trips(user_id,country_iso2,start_date) values (a,'JP','2027-03-01');
end $$;
S
