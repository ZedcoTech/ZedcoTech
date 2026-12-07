import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UserContext = createContext(null);
export const useUser = () => useContext(UserContext);

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('@shahrzad_user');
        if (raw) setUser(JSON.parse(raw));
      } catch {}
      setLoading(false);
    })();
  }, []);

  const saveUser = async (u) => {
    setUser(u);
    try {
      await AsyncStorage.setItem('@shahrzad_user', JSON.stringify(u));
      await AsyncStorage.setItem(`@shahrzad_account_${u.username.toLowerCase()}`, JSON.stringify(u));
    } catch {}
  };

  const logout = async () => {
    setUser(null);
    try { await AsyncStorage.removeItem('@shahrzad_user'); } catch {}
  };

  return (
    <UserContext.Provider value={{ user, setUser: saveUser, logout, loading }}>
      {children}
    </UserContext.Provider>
  );
}