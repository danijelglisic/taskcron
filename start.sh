#!/bin/sh
# Run migrations before starting the app
npx prisma migrate deploy

# Start the application
node server.js
