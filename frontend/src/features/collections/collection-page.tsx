import { getRouteApi } from '@tanstack/react-router'
import { CollectionLoader } from './collection-loader'
import { EntryList } from './entry-list'

const route = getRouteApi('/_app/collections/$key')

export function CollectionPage() {
  const { key } = route.useParams()

  return (
    <CollectionLoader collectionKey={key} back={{ to: '/leads', label: 'Go to leads' }}>
      {(collection) => <EntryList key={collection.id} collection={collection} />}
    </CollectionLoader>
  )
}
