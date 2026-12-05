// /.netlify/functions/admin : website editor login, publish, password, enquiries. Logic in ../lib/admin-core.mjs.
import { getStore } from '@netlify/blobs';
import { handle, githubPublisher } from '../lib/admin-core.mjs';
import { blobStore } from '../lib/store.mjs';

export default async (req) => handle(req, process.env, githubPublisher(process.env), blobStore(getStore));
