# Deploy Checklist

## Files safe to publish

- Frontend files in the project root
- `mysql_express_backend/src`
- `mysql_express_backend/sql`
- `mysql_express_backend/render.yaml`
- `mysql_express_backend/package.json`
- `mysql_express_backend/.env.production.example`

## Files that must stay private

- `.env`
- `mysql_express_backend/.env`
- local database files
- local firmware uploads
- `node_modules`

## Before first cloud deploy

1. Create a GitHub repository for the project.
2. Upload the project while keeping ignored files out of the repo.
3. Connect that repository to Render as a Web Service.
4. Add production environment variables from `.env.production.example`.
5. Use `/health` as the health check route.
6. Run the SQL migrations on the cloud MySQL database.
7. Change the ESP32 server URL to the final HTTPS domain.
