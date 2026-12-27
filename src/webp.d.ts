// A picture that becomes part of a script. Its import is the picture itself, written as an address.
declare module '*.webp' {
  const address: string;
  export default address;
}
