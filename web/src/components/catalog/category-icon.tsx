import {
  Droplets,
  FlaskConical,
  Leaf,
  Package,
  Shovel,
  Sprout,
  Sun,
  Tractor,
  Wheat,
  Wrench,
} from 'lucide-react';

export function CategoryIcon({
  iconName,
  className = 'h-5 w-5',
}: {
  iconName?: string | null;
  className?: string;
}) {
  const key = iconName ? iconName.trim().toLowerCase() : '';
  switch (key) {
    case '':
    case 'sprout':
    case 'seed':
    case 'seeds':
      return <Sprout aria-hidden="true" className={className} />;
    case 'tractor':
    case 'machinery':
      return <Tractor aria-hidden="true" className={className} />;
    case 'wrench':
    case 'tools':
    case 'hand-tools':
      return <Wrench aria-hidden="true" className={className} />;
    case 'shovel':
      return <Shovel aria-hidden="true" className={className} />;
    case 'flask-conical':
    case 'fertilizer':
    case 'fertilizers':
      return <FlaskConical aria-hidden="true" className={className} />;
    case 'leaf':
    case 'organic':
      return <Leaf aria-hidden="true" className={className} />;
    case 'droplets':
    case 'irrigation':
      return <Droplets aria-hidden="true" className={className} />;
    case 'wheat':
    case 'grain':
      return <Wheat aria-hidden="true" className={className} />;
    case 'sun':
    case 'solar':
      return <Sun aria-hidden="true" className={className} />;
    default:
      return <Package aria-hidden="true" className={className} />;
  }
}
