import Image from 'next/image';

export function Logo() {
  return (
    <Image
      src="https://cdn.shopify.com/s/files/1/0712/6263/4211/files/Logo_Health_Nest.jpg?v=1755776426"
      alt="Health Nest Bardhaman Logo"
      width={32}
      height={32}
      className="rounded-full"
    />
  );
}
