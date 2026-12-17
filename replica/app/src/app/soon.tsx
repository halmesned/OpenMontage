import { Screen, Card } from '../ui/Screen';
import { EmptyState } from '../ui/EmptyState';
import { t } from '../i18n/ar';
export default function Soon() {
  return <Screen><Card><EmptyState title={t.stub.title} body={t.stub.body} /></Card></Screen>;
}
