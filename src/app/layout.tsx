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

const description =
  'Open-source shot-by-shot strokes gained tracking for any golf course. Bring your own scorecard.';

export const metadata: Metadata = {
  title: {
    default: 'OpenStats: strokes gained for your golf course',
    template: '%s · OpenStats',
  },
  description,
  applicationName: 'OpenStats',
  // Saved to a phone's home screen, it opens like an app: no browser bars.
  appleWebApp: {
    capable: true,
    title: 'OpenStats',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    siteName: 'OpenStats',
    title: 'OpenStats: strokes gained for your golf course',
    description,
  },
};

export const viewport: Viewport = {
  // Matches the top of the gradient grounds so the status bar blends in.
  themeColor: '#101a2e',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * Clerk's sign-in and account screens default to a white card. These match
 * them to the app's dark glass so signing in doesn't feel like leaving it.
 */
const clerkAppearance = {
  variables: {
    colorPrimary: 'hsl(150, 62%, 45%)',
    colorTextOnPrimaryBackground: 'hsl(160, 60%, 8%)',
    colorBackground: 'hsl(215, 28%, 13%)',
    colorInputBackground: 'hsl(215, 30%, 9%)',
    colorText: 'hsl(40, 20%, 97%)',
    colorTextSecondary: 'hsl(210, 14%, 72%)',
    colorInputText: 'hsl(40, 20%, 97%)',
    colorNeutral: 'hsl(0, 0%, 100%)',
    colorDanger: 'hsl(8, 82%, 62%)',
    borderRadius: '0.9rem',
    fontFamily: 'var(--font-sans), ui-sans-serif, system-ui, sans-serif',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const content = publishableKey ? (
    <ClerkProvider publishableKey={publishableKey} appearance={clerkAppearance}>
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
      <body className="bg-background font-body antialiased">
        {content}
      </body>
    </html>
  );
}
