import { Metadata } from 'next';
import EditorLayoutClient from './EditorLayoutClient';
import { editorMetadata, editorStructuredData } from '../metadata';

export const metadata: Metadata = editorMetadata;

export default function EditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(editorStructuredData) }}
      />
      <EditorLayoutClient>{children}</EditorLayoutClient>
    </>
  );
}
