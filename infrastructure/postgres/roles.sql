-- Group roles. Assign table privileges and membership after the schema is approved.
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'veloaxis_runtime') THEN
        CREATE ROLE veloaxis_runtime NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'veloaxis_readonly') THEN
        CREATE ROLE veloaxis_readonly NOLOGIN;
    END IF;
END
$$;
