import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { EcommerceShopView } from './EcommerceShopView';

export const EcommerceStorefront: React.FC<{ onOpenLogin?: () => void }> = ({ onOpenLogin }) => {
  const { openModal } = useApp();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('policy')) {
      openModal('policies');
    }
  }, [openModal]);

  return <EcommerceShopView mode="public" onOpenLogin={onOpenLogin} />;
};
