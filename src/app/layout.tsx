import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { ClerkProvider } from '@clerk/nextjs';

const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'OpenStats',
  description:
    'Open-source shot-by-shot strokes gained tracking for any golf course. Bring your own scorecard.',
};

export const viewport: Viewport = {
  themeColor: '#0d1f24',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const content = publishableKey ? (
    <ClerkProvider publishableKey={publishableKey}>
      {children}
      <Toaster />
    </ClerkProvider>
  ) : (
    <>
      {children}
      <Toaster />
    </>
  );

  return (
    <html
      lang="en"
      className={cn('h-full dark', sans.variable, display.variable, mono.variable)}
      suppressHydrationWarning
    >
      <body className={cn('h-full min-h-screen bg-background font-body antialiased')}>
        {content}
      </body>
    </html>
  );
}
