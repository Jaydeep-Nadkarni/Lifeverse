import { MongoMemoryServer } from 'mongodb-memory-server';

// A real MongoDB, started for the test run and thrown away afterwards.
export async function setup(project) {
  const server = await MongoMemoryServer.create();
  project.provide('mongoUri', server.getUri());
  return () => server.stop();
}
