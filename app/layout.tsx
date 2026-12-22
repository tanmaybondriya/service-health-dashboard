import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Service Health | Operations overview',
  description: 'Explore service requests, errors and infrastructure costs.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
