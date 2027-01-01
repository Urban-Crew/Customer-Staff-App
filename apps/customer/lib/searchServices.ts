import type { Service, ServiceVariant } from '@ub/shared-types';

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

export function searchServices(services: Service[], query: string) {
  const phrase = normalize(query);
  if (!phrase) return [];
  const words = phrase.split(' ');
  const matches = (text: string) => words.every((word) => text.includes(word));

  return services
    .flatMap<{ service: Service; rank: number; variant?: ServiceVariant }>((service) => {
      const name = normalize(service.name);
      const main = normalize([name, service.categoryName, service.subCategoryName].join(' '));
      const rank = name === phrase ? 0 : name.startsWith(phrase) ? 1 : matches(name) ? 2 : 3;
      if (matches(main)) return [{ service, rank }];
      const variant = service.variants?.find((item) => matches(normalize(main + ' ' + item.name)));
      if (variant) return [{ service, rank: 4, variant }];
      if (matches(normalize(main + ' ' + (service.description ?? '')))) {
        return [{ service, rank: 5 }];
      }
      return [];
    })
    .sort((a, b) => a.rank - b.rank);
}
