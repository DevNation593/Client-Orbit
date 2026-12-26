import "@testing-library/jest-dom/vitest";

// jsdom does not implement Blob.prototype.arrayBuffer, which browsers have.
if (!("arrayBuffer" in Blob.prototype))
  Object.defineProperty(Blob.prototype, "arrayBuffer", {
    value(this: Blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    },
  });
