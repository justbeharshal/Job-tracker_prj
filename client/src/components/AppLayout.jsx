import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';

export default function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <div className="flex flex-1 flex-col animate-page-in">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
}
