import { describe, test, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { buildSchema, parse, validate, type GraphQLSchema } from 'graphql';
import { DOCUMENTS } from './request';
import './index';

// Checks every document the app sends against cluster-notebook's schema.graphql. The schema is read
// from a cluster-notebook checkout (CLUSTER_NOTEBOOK_SCHEMA, or the sibling repository); cluster-notebook
// is private, so it is not copied into this public repository, and without a checkout the test is skipped.
const schemaPath = process.env.CLUSTER_NOTEBOOK_SCHEMA
  ?? path.resolve(import.meta.dirname, '../../../../../cluster-notebook/schema.graphql');

describe.skipIf(!existsSync(schemaPath))('GraphQL documents match cluster-notebook schema.graphql', () => {
  // Read in the tests, not here: a skipped describe's body still runs while tests are collected.
  let schema: GraphQLSchema | undefined;
  const loaded = () => (schema ??= buildSchema(readFileSync(schemaPath, 'utf8')));

  test('there are documents to check', () => {
    expect(Object.keys(DOCUMENTS).length).toBeGreaterThan(0);
  });

  test.each(Object.entries(DOCUMENTS))('%s', (_name, document) => {
    expect(validate(loaded(), parse(document)).map(e => e.message)).toEqual([]);
  });
});
