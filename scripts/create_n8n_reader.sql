SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'reader_user', :'reader_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'reader_user')
\gexec

SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', :'reader_user', :'reader_password')
\gexec

GRANT CONNECT ON DATABASE :"database" TO :"reader_user";
GRANT USAGE ON SCHEMA public TO :"reader_user";
REVOKE CREATE ON SCHEMA public FROM :"reader_user";
GRANT SELECT ON ALL TABLES IN SCHEMA public TO :"reader_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
  GRANT SELECT ON TABLES TO :"reader_user";
