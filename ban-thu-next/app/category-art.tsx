// These are the exact original photos approved for the Gold Edition homepage.
export type CategoryArtKind = 'white30' | 'fan-original' | 'lensmate-red'

export function CategoryArt({ kind }: { kind: CategoryArtKind }) {
  return <span className={'category-art category-art-' + kind} aria-hidden="true"><span className="category-art-crop" /></span>
}
