import { MongoMemoryReplSet } from 'mongodb-memory-server';

// A real MongoDB, started for the test run and thrown away afterwards.
// Transactions need a replica set, so this is one with a single member.
export async function setup(project) {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  project.provide('mongoUri', server.getUri());
  return () => server.stop();
}
