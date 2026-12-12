import { wasm as wasm_tester } from "circom_tester";
import path from "path";

const MAX_LEN = 1024;
const MAX_SUBSTRING_LEN = 128;

describe("CountSubstringOccurrencesPacked Circuit", () => {
    jest.setTimeout(10 * 60 * 1000); // 10 minutes

    let circuit: any;

    beforeAll(async () => {
        circuit = await wasm_tester(
            path.join(
                __dirname,
                "./test-circuits/count-substring-occurrences-packed-test.circom"
            ),
            {
                recompile: true,
                include: path.join(__dirname, "../../../node_modules"),
                output: path.join(__dirname, "./compiled-test-circuits"),
            }
        );
    });

    // MAX_BYTES_IN_FIELD is 31, so a 128-byte pattern is packed into 5 blocks
    // of 31, 31, 31, 31 and 4 bytes.
    it("should count every fully in-bounds window", async () => {
        const input = {
            in: Array(MAX_LEN).fill(1),
            substring: Array(MAX_SUBSTRING_LEN).fill(1),
        };
        const witness = await circuit.calculateWitness(input);
        await circuit.checkConstraints(witness);
        // Windows 0..896 read 128 in-bounds bytes; window 897 would read
        // index 1024, which is zero-padded and breaks the match.
        expect(witness[1]).toBe(897n);
    });

    it("should not match once the pattern's final partial block differs", async () => {
        const substring = Array(MAX_SUBSTRING_LEN).fill(1);
        substring[MAX_SUBSTRING_LEN - 1] = 2;
        const input = {
            in: Array(MAX_LEN).fill(1),
            substring,
        };
        const witness = await circuit.calculateWitness(input);
        await circuit.checkConstraints(witness);
        // Byte 127 lives in the 4-byte tail block: no window can ever carry a
        // 2 there while the all-ones input is padded with 0 past the end.
        expect(witness[1]).toBe(0n);
    });

    it("should reject a zero pattern byte", async () => {
        const substring = Array(MAX_SUBSTRING_LEN).fill(1);
        substring[7] = 0;
        const input = {
            in: Array(MAX_LEN).fill(1),
            substring,
        };
        await expect(async () => {
            await circuit.calculateWitness(input);
        }).rejects.toThrow("Assert Failed");
    });

    it("should reject an input value outside the byte domain", async () => {
        const input = {
            in: Array(MAX_LEN).fill(1),
            substring: Array(MAX_SUBSTRING_LEN).fill(1),
        };
        input.in[10] = 256;
        await expect(async () => {
            await circuit.calculateWitness(input);
        }).rejects.toThrow("Assert Failed");
    });
});
