// /.netlify/functions/admin : website editor login + publish. Logic in ../lib/admin-core.mjs.
import { handle, githubPublisher } from '../lib/admin-core.mjs';

export default async (req) => handle(req, process.env, githubPublisher(process.env));
