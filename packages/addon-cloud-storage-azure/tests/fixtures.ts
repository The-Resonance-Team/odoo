import { type UserDelegationKey, createUserDelegationKey } from '../index';

// From addons/cloud_storage_azure/tests/test_cloud_storage_azure.py
// TestCloudStorageAzureCommon.setUp.
export const DUMMY_USER_DELEGATION_KEY: UserDelegationKey = createUserDelegationKey({
  signedOid: 'signed_oid',
  signedTid: 'signed_tid',
  signedStart: '2026-01-01T00:00:00Z',
  signedExpiry: '2026-01-08T00:00:00Z',
  signedService: 'b',
  signedVersion: '2023-11-03',
  value: 'KEHG9q+1y6XGLHkDNv3pR2DhmbOfxeTf5KAJ5/ssNpU=',
});

export const DUMMY_USER_DELEGATION_KEY_XML = `<?xml version="1.0" encoding="utf-8"?>
        <UserDelegationKey>
            <SignedOid>signed_oid</SignedOid>
            <SignedTid>signed_tid</SignedTid>
            <SignedStart>2026-01-01T00:00:00Z</SignedStart>
            <SignedExpiry>2026-01-08T00:00:00Z</SignedExpiry>
            <SignedService>b</SignedService>
            <SignedVersion>2023-11-03</SignedVersion>
            <Value>KEHG9q+1y6XGLHkDNv3pR2DhmbOfxeTf5KAJ5/ssNpU=</Value>
        </UserDelegationKey>`;
