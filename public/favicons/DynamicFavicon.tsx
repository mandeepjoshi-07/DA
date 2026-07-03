"use client"

import Head from 'next/head';
import Script from 'next/script';
import { useEffect, useState } from 'react';

const DynamicFavicon = ({ faviconUrl, favOrgName, GTMCode }: any) => {
  const [favicon, setFavicon] = useState(faviconUrl);
  const [favName, setFavName] = useState(favOrgName);
  const [gtmCode, setGtmCode] = useState(GTMCode);


  useEffect(() => {
    setFavicon(faviconUrl);
    setFavName(favOrgName);
    setGtmCode(GTMCode);
  }, [faviconUrl, favOrgName, GTMCode]);
  return (
    <Head>
      <link rel="icon" href={favicon} />
      <title>{favName}</title>
    </Head>
  );
};

export default DynamicFavicon; 