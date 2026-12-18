import { router } from 'expo-router';

import { RecordList } from '@/components/health/RecordList';
import type { Food } from '@/types/food';

import { dataSummary, foodSubtitle } from './format';

/** Foods as rows: name, category and form, which indicators have data. */
export function FoodList({ foods }: { foods: readonly Food[] }) {
  return (
    <RecordList
      items={foods.map((food) => ({
        key: food.id,
        title: food.nameUk,
        lines: [foodSubtitle(food), dataSummary(food)],
        onPress: () =>
          router.push({
            pathname: '/nutrition/food/[id]',
            params: { id: food.id },
          }),
      }))}
    />
  );
}
