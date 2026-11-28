import express from 'express';
import { bootstrap } from './dist/bootstrap.js';

// The Express builder detects a direct Express import in the entrypoint.
const { app } = bootstrap(process.env, { instance: express(), serverless: true });
export default app;
