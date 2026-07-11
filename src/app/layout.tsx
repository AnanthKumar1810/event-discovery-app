import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AP & Global Event Finder",
  description: "Discover offline hackathons, meetups in Andhra Pradesh, and global online competitions in one place.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Event Finder",
  },
  icons: {
    apple: "/icon.jpg",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js')
                    .then(reg => console.log('Service worker registered:', reg))
                    .catch(err => console.error('Service worker registration failed:', err));
                });
              }
            `,
          }}
        />
      </head>
      <body style={{ margin: 0, padding: 0, backgroundColor: "#09090b", color: "#f4f4f5" }}>
        {children}
      </body>
    </html>
  );
}

