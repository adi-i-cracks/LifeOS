import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import { initDatabase } from '../services/database';

interface DatabaseContextProps {
  db: SQLite.SQLiteDatabase | null;
  isLoading: boolean;
}

const DatabaseContext = createContext<DatabaseContextProps>({
  db: null,
  isLoading: true,
});

export const DatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const setup = async () => {
      try {
        const database = await initDatabase();
        setDb(database);
      } catch (error) {
        console.error('Failed to initialize database', error);
      } finally {
        setIsLoading(false);
      }
    };

    setup();
  }, []);

  return (
    <DatabaseContext.Provider value={{ db, isLoading }}>
      {children}
    </DatabaseContext.Provider>
  );
};

export const useDatabase = () => useContext(DatabaseContext);
