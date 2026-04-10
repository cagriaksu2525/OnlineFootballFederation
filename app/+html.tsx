import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

/**
 * This file is web-only and used to configure the root HTML for every web page during static rendering.
 * The contents of this function only run in Node.js and are not included in the browser bundle.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="tr">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, maximum-scale=1, user-scalable=0" />

        {/* PWA / iOS Meta Tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ONLINE FOOTBALL FEDERATION" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#0a0e14" />

        {/* 
          Disable body scrolling on web. This makes the experience feel more like a native app.
          This is common for native apps and PWAs.
        */}
        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: `
          body {
            background-color: #0a0e14;
            overscroll-behavior-y: none;
          }
        ` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
