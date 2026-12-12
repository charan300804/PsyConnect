'use server';

import { db } from '@/lib/firebase';
import {
  collection,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  serverTimestamp,
  query,
  orderBy,
  where,
  DocumentData,
  QuerySnapshot,
} from 'firebase/firestore';

/**
 * Adds a document to a specified Firestore collection.
 */
export async function addDocument<T extends object>(collectionName: string, data: T) {
  try {
    const docRef = await addDoc(collection(db, collectionName), {
      ...data,
      createdAt: serverTimestamp(),
    });
    return { id: docRef.id, ...data };
  } catch (error) {
    console.error(`Error adding document to ${collectionName}:`, error);
    throw new Error('Failed to save data to the database.');
  }
}

/**
 * Updates fields on an existing Firestore document.
 */
export async function updateDocument<T extends object>(
  collectionName: string,
  docId: string,
  updates: Partial<T>
) {
  try {
    const docRef = doc(db, collectionName, docId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    return { id: docId, ...updates };
  } catch (error) {
    console.error(`Error updating document ${docId} in ${collectionName}:`, error);
    throw new Error('Failed to update data in the database.');
  }
}

/**
 * Retrieves all documents from a specified Firestore collection.
 */
export async function getCollection<T>(
  collectionName: string,
  orderField: string = 'createdAt',
  orderDirection: 'asc' | 'desc' = 'desc'
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), orderBy(orderField, orderDirection));
    const querySnapshot = await getDocs(q);
    return snapshotToDataArray<T>(querySnapshot);
  } catch (error) {
    console.error(`Error getting collection ${collectionName}:`, error);
    throw new Error('Failed to fetch data from the database.');
  }
}

/**
 * Retrieves documents from a collection based on a specific query.
 */
export async function getCollectionWhere<T>(
  collectionName: string,
  field: string,
  operator: '==' | '!=' | '<' | '<=' | '>' | '>=',
  value: unknown
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), where(field, operator, value));
    const querySnapshot = await getDocs(q);
    return snapshotToDataArray<T>(querySnapshot);
  } catch (error) {
    console.error(`Error querying collection ${collectionName}:`, error);
    throw new Error('Failed to query data from the database.');
  }
}

function snapshotToDataArray<T>(snapshot: QuerySnapshot<DocumentData>): T[] {
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() } as T));
}
