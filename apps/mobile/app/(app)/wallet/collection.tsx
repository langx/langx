import { useLocalSearchParams } from 'expo-router'
import {
  collectionKind,
  StoreCollectionScreenV3,
} from '../../../src/screens/StoreCollectionScreenV3'

/** One of the store's collections — `?kind=frame`, `title` or `stickers`. */
export default function StoreCollectionRoute() {
  const { kind } = useLocalSearchParams<{ kind?: string }>()
  return <StoreCollectionScreenV3 kind={collectionKind(kind)} />
}
