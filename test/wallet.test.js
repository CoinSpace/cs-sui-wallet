/* eslint-disable max-len */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sinon from 'sinon';

import { Amount } from '@coinspace/cs-common';
import { Transaction } from '@mysten/sui/transactions';
import Wallet, { SUITransaction } from '@coinspace/cs-sui-wallet';
import { fromBase58, fromBase64, fromHex, normalizeStructTag, toHex } from '@mysten/sui/utils';

async function loadFixtires() {
  const fixtures = {};
  const files = await fs.readdir('./test/fixtures');
  for (const file of files) {
    if (file.endsWith('.json')) {
      const filePath = path.join('./test/fixtures', file);
      fixtures[file.replace('.json', '')] = JSON.parse(await fs.readFile(filePath, 'utf-8'));
    }
  }
  return fixtures;
}

// either dismiss upset disease clump hazard paddle twist fetch tissue hello buyer
const SEED = fromHex('3e818cec5efc7505369fae3f162af61130b673fa9b40e5955d5cde22a85afa03748d074356a281a5fc1dbd0b721357c56095a54de8d4bc6ecaa288f300776ae4');
const PRIVATE_KEY = 'suiprivkey1qzhq2ev9ly6gd9tkq4kkd63wygy9jsq4864hwpd7me3wyvfnx2naw87qevg';
const PUBLIC_KEY = {
  data: '5062dfe5df8e95cc8368a01771306833a8e774f4d31a0716fb381718451979aa',
  settings: {
    bip44: "m/44'/784'/0'/0'/0'",
  },
};
const ADDRESS = '0x0e6a8dcaee3fc4769c650bc914b0a2b35e60ba1f06839a6f7b308feaafa3e509';
const SECOND_ADDRESS = '0xcc2bd176a478baea9a0de7a24cd927661cc6e860d5bacecb9a138ef20dbab231';
const SUI_PRICE = 4.19;

const FIXTURES = await loadFixtires();

function balanceOf({ data }, addressBalance = 0n) {
  const coinBalance = data.reduce((sum, item) => sum + BigInt(item.balance), 0n);
  return {
    balance: (coinBalance + BigInt(addressBalance)).toString(),
    coinBalance: coinBalance.toString(),
    addressBalance: addressBalance.toString(),
  };
}

const sui = {
  _id: 'sui@sui',
  asset: 'sui',
  platform: 'sui',
  type: 'coin',
  decimals: 9,
};
const usdcAtSui = {
  _id: 'usd-coin@sui',
  asset: 'usd-coin',
  platform: 'sui',
  type: 'token',
  address: '0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC',
  decimals: 6,
};
let defaultOptionsCoin;
let defaultOptionsToken;

describe('SUI Wallet', () => {
  beforeEach(() => {
    defaultOptionsCoin = {
      crypto: sui,
      platform: sui,
      cache: { get() {}, set() {} },
      settings: {},
      request(...args) { console.log(args); },
      apiNode: 'node',
      storage: { get() {}, set() {}, save() {} },
    };

    defaultOptionsToken = {
      crypto: usdcAtSui,
      platform: sui,
      cache: { get() {}, set() {} },
      settings: {},
      request(...args) { console.log(args); },
      apiNode: 'node',
      storage: { get() {}, set() {}, save() {} },
    };
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('constructor', () => {
    it('create wallet instance (coin)', () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      assert.equal(wallet.state, Wallet.STATE_CREATED);
    });

    it('create wallet instance (token)', () => {
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      assert.equal(wallet.state, Wallet.STATE_CREATED);
      assert.equal(wallet.tokenUrl, 'https://suiscan.xyz/mainnet/coin/0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC');
    });

    it('wallet should have tokenUrl static method', () => {
      const url = Wallet.tokenUrl('sui', '0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC', false);
      assert.equal(url, 'https://suiscan.xyz/mainnet/coin/0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC');
    });
  });

  describe('create wallet', () => {
    it('should create new wallet with seed (coin)', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.create(SEED);
      assert.equal(wallet.state, Wallet.STATE_INITIALIZED);
      assert.equal(wallet.address, ADDRESS);
    });

    it('should create new wallet with seed (token)', async () => {
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.create(SEED);
      assert.equal(wallet.state, Wallet.STATE_INITIALIZED);
      assert.equal(wallet.address, ADDRESS);
    });

    it('should fails without seed', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await assert.rejects(async () => {
        await wallet.create();
      }, {
        name: 'TypeError',
        message: 'seed must be an instance of Uint8Array or Buffer, undefined provided',
      });
    });
  });

  describe('open wallet', () => {
    it('should open wallet with public key (coin)', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      assert.equal(wallet.state, Wallet.STATE_INITIALIZED);
      assert.equal(wallet.address, ADDRESS);
    });

    it('should open wallet with public key (token)', async () => {
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      assert.equal(wallet.state, Wallet.STATE_INITIALIZED);
      assert.equal(wallet.address, ADDRESS);
    });

    it('should fails without public key', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await assert.rejects(async () => {
        await wallet.open();
      }, {
        name: 'TypeError',
        message: 'publicKey must be an instance of Object with data property',
      });
    });
  });

  describe('storage', () => {
    it('should load initial balance from storage (coin)', async () => {
      sinon.stub(defaultOptionsCoin.storage, 'get')
        .withArgs('balance').returns('1234567890');
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      assert.equal(wallet.balance.value, 1234567890n);
    });

    it('should load initial balance from storage (token)', async () => {
      sinon.stub(defaultOptionsToken.storage, 'get')
        .withArgs('balance').returns('1234567890');
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      assert.equal(wallet.balance.value, 1234567890n);
    });
  });

  describe('load', () => {
    it('should load wallet (coin)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']));
      const storage = sinon.mock(defaultOptionsCoin.storage);
      storage.expects('set').once().withArgs('balance', '4936421995');
      storage.expects('save').once();
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      assert.equal(wallet.state, Wallet.STATE_LOADED);
      assert.equal(wallet.balance.value, 4936421995n);
      storage.verify();
    });

    it('should load wallet (token)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['tokens'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['tokens']));
      const storage = sinon.mock(defaultOptionsToken.storage);
      storage.expects('set').once().withArgs('balance', '700000000');
      storage.expects('save').once();
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      assert.equal(wallet.state, Wallet.STATE_LOADED);
      assert.equal(wallet.balance.value, 700000000n);
      storage.verify();
    });

    it('should set STATE_ERROR on error', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).rejects();
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await assert.rejects(async () => {
        await wallet.load();
      });
      assert.equal(wallet.state, Wallet.STATE_ERROR);
    });
  });

  describe('getPublicKey', () => {
    it('should export public key', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.create(SEED);
      const publicKey = wallet.getPublicKey();
      assert.deepEqual(publicKey, PUBLIC_KEY);
    });

    it('public key is valid', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.create(SEED);
      const publicKey = wallet.getPublicKey();
      const secondWalet = new Wallet({
        ...defaultOptionsCoin,
      });
      secondWalet.open(publicKey);
      assert.equal(wallet.address, secondWalet.address);
    });
  });

  describe('getPrivateKey', () => {
    it('should export private key', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.create(SEED);
      const privateKey = wallet.getPrivateKey(SEED);
      assert.deepEqual(privateKey, [{
        address: ADDRESS,
        privatekey: PRIVATE_KEY,
      }]);
    });
  });

  describe('validators', () => {
    describe('validateAddress', () => {
      let wallet;
      beforeEach(async () => {
        sinon.stub(defaultOptionsCoin, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']));
        wallet = new Wallet({
          ...defaultOptionsCoin,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();
      });

      it('valid address', async () => {
        assert.ok(await wallet.validateAddress({ address: SECOND_ADDRESS }));
      });

      it('invalid address', async () => {
        await assert.rejects(async () => {
          await wallet.validateAddress({ address: '123' });
        }, {
          name: 'InvalidAddressError',
          message: 'Invalid address "123"',
        });
      });

      it('own address', async () => {
        await assert.rejects(async () => {
          await wallet.validateAddress({ address: ADDRESS });
        }, {
          name: 'DestinationEqualsSourceError',
          message: 'Destination address equals source address',
        });
      });
    });

    describe('validateAmount (coin)', () => {
      it('should be valid amount', async () => {
        sinon.stub(defaultOptionsCoin, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v4/csfee',
            params: { crypto: 'sui@sui' },
          }).resolves(FIXTURES['csfee'])
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-coin']);
        const wallet = new Wallet({
          ...defaultOptionsCoin,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        const valid = await wallet.validateAmount({
          address: SECOND_ADDRESS,
          amount: new Amount(1_000000000n, wallet.crypto.decimals),
          price: SUI_PRICE,
        });
        assert.ok(valid);
      });

      it('throw on small amount', async () => {
        sinon.stub(defaultOptionsCoin, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v4/csfee',
            params: { crypto: 'sui@sui' },
          }).resolves(FIXTURES['csfee'])
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-coin']);
        const wallet = new Wallet({
          ...defaultOptionsCoin,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        await assert.rejects(async () => {
          await wallet.validateAmount({
            address: SECOND_ADDRESS,
            amount: new Amount(0n, wallet.crypto.decimals),
            price: SUI_PRICE,
          });
        }, {
          name: 'SmallAmountError',
          message: 'Small amount',
          amount: new Amount(1n, wallet.crypto.decimals),
        });
      });

      it('throw on big amount', async () => {
        sinon.stub(defaultOptionsCoin, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v4/csfee',
            params: { crypto: 'sui@sui' },
          }).resolves(FIXTURES['csfee'])
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-coin']);
        const wallet = new Wallet({
          ...defaultOptionsCoin,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        await assert.rejects(async () => {
          await wallet.validateAmount({
            address: SECOND_ADDRESS,
            amount: new Amount(200_000000000n, wallet.crypto.decimals),
            price: SUI_PRICE,
          });
        }, {
          name: 'BigAmountError',
          message: 'Big amount',
          amount: new Amount(4859858950n, wallet.crypto.decimals),
        });
      });
    });

    describe('validateAmount (token)', () => {
      it('should be valid amount', async () => {
        sinon.stub(defaultOptionsToken, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['tokens'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['tokens']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-token']);
        const wallet = new Wallet({
          ...defaultOptionsToken,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        const valid = await wallet.validateAmount({
          address: SECOND_ADDRESS,
          amount: new Amount(1_00000000n, wallet.crypto.decimals),
        });
        assert.ok(valid);
      });

      it('throw insufficient coin', async () => {
        sinon.stub(defaultOptionsToken, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves({ data: [] })
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf({ data: [] }))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['tokens'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['tokens']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-token']);
        const wallet = new Wallet({
          ...defaultOptionsToken,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        await assert.rejects(async () => {
          await wallet.validateAmount({
            address: SECOND_ADDRESS,
            amount: new Amount(123n, wallet.crypto.decimals),
            price: SUI_PRICE,
          });
        }, {
          name: 'InsufficientCoinForTransactionFeeError',
          message: 'Insufficient funds to pay the transaction fee',
          amount: new Amount(4323624n, wallet.platform.decimals),
        });
      });

      it('throw on small amount', async () => {
        sinon.stub(defaultOptionsToken, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['tokens'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['tokens']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-token']);
        const wallet = new Wallet({
          ...defaultOptionsToken,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        await assert.rejects(async () => {
          await wallet.validateAmount({
            address: SECOND_ADDRESS,
            amount: new Amount(0n, wallet.crypto.decimals),
            price: SUI_PRICE,
          });
        }, {
          name: 'SmallAmountError',
          message: 'Small amount',
          amount: new Amount(1n, wallet.crypto.decimals),
        });
      });

      it('throw on big amount', async () => {
        sinon.stub(defaultOptionsToken, 'request')
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['coins'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['coins']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
            baseURL: 'node',
            headers: sinon.match.any,
            params: sinon.match.any,
          }).resolves(FIXTURES['tokens'])
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves(balanceOf(FIXTURES['tokens']))
          .withArgs({
            seed: 'device',
            method: 'GET',
            url: 'api/v1/gasPrice',
            baseURL: 'node',
            headers: sinon.match.any,
          }).resolves({ price: 1000 })
          .withArgs({
            seed: 'device',
            method: 'POST',
            url: 'api/v1/transaction/dryRun',
            baseURL: 'node',
            headers: sinon.match.any,
            data: {
              transaction: sinon.match.string,
            },
          }).resolves(FIXTURES['estimate-token']);
        const wallet = new Wallet({
          ...defaultOptionsToken,
        });
        await wallet.open(PUBLIC_KEY);
        await wallet.load();

        await assert.rejects(async () => {
          await wallet.validateAmount({
            address: SECOND_ADDRESS,
            amount: new Amount(200_00000000n, wallet.crypto.decimals),
            price: SUI_PRICE,
          });
        }, {
          name: 'BigAmountError',
          message: 'Big amount',
          amount: new Amount(7_00000000n, wallet.crypto.decimals),
        });
      });
    });

    describe('validateDerivationPath', () => {
      let wallet;
      beforeEach(async () => {
        wallet = new Wallet({
          ...defaultOptionsCoin,
        });
      });

      it('valid path', () => {
        assert.equal(wallet.validateDerivationPath("m/44'/784'/1'/2'/3'"), true);
      });

      it('invalid path', () => {
        assert.equal(wallet.validateDerivationPath("m/44'/784'/0'/0/0'"), false);
      });
    });
  });

  describe('estimateTransactionFee', () => {
    it('should estimate transaction fee (coin)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v4/csfee',
          params: { crypto: 'sui@sui' },
        }).resolves(FIXTURES['csfee'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-coin']);
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const fee = await wallet.estimateTransactionFee({
        address: SECOND_ADDRESS,
        amount: new Amount(1n, wallet.crypto.decimals),
        price: SUI_PRICE,
      });
      assert.equal(fee.value, 76563045n);
    });

    it('should estimate transaction fee (token)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['tokens'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['tokens']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-token']);
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const fee = await wallet.estimateTransactionFee({
        address: SECOND_ADDRESS,
        amount: new Amount(1n, wallet.crypto.decimals),
      });
      assert.equal(fee.value, 4323624n);
    });
  });

  describe('estimateMaxAmount', () => {
    it('should correct estimate max amount (coin)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v4/csfee',
          params: { crypto: 'sui@sui' },
        }).resolves(FIXTURES['csfee'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-coin']);
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS, price: SUI_PRICE });
      assert.equal(maxAmount.value, 4859858950n);
    });

    it('should correct estimate max amount (coin many objects)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves({ data: Array(500).fill(FIXTURES['coins'].data[0]) })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf({ data: Array(500).fill(FIXTURES['coins'].data[0]) }))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v4/csfee',
          params: { crypto: 'sui@sui' },
        }).resolves(FIXTURES['csfee'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-coin']);
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS, price: SUI_PRICE });
      assert.equal(maxAmount.value, 24870682588n);
    });

    it('should correct estimate max amount (token)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['tokens'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['tokens']));
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS });
      assert.equal(maxAmount.value, 700000000n);
    });

    it('should correct estimate max amount (token many object)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves({ data: Array(500).fill(FIXTURES['tokens'].data[0]) })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf({ data: Array(500).fill(FIXTURES['tokens'].data[0]) }));
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS });
      assert.equal(maxAmount.value, 25000000000n);
    });
  });

  describe('createTransaction', () => {
    it('should create valid transaction (coin)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v4/csfee',
          params: { crypto: 'sui@sui' },
        }).resolves(FIXTURES['csfee'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-coin'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/send',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
            signature: sinon.match.string,
          },
        }).resolves(FIXTURES['transaction-coin']);
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();

      assert.equal(wallet.balance.value, 4_936421995n);
      await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(1_000000000, wallet.crypto.decimals),
        price: SUI_PRICE,
      }, SEED);
      assert.equal(wallet.balance.value, 3_871195451n);
    });

    it('should create valid transaction (token)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['tokens'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['tokens']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/gasPrice',
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves({ price: 1000 })
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v4/csfee',
          params: { crypto: 'sui@sui' },
        }).resolves(FIXTURES['csfee'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/dryRun',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
          },
        }).resolves(FIXTURES['estimate-token'])
        .withArgs({
          seed: 'device',
          method: 'POST',
          url: 'api/v1/transaction/send',
          baseURL: 'node',
          headers: sinon.match.any,
          data: {
            transaction: sinon.match.string,
            signature: sinon.match.string,
          },
        }).resolves(FIXTURES['transaction-token']);
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();

      await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(1_00000000, wallet.crypto.decimals),
      }, SEED);
      assert.equal(wallet.balance.value, 6_00000000n);
    });
  });

  describe('loadTransactions', () => {
    it('should load transactions (coin)', async () => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/address/${ADDRESS}/transactions`,
          params: {
            cursor: undefined,
            limit: 10,
          },
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(FIXTURES['transactions']);
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();

      const res = await wallet.loadTransactions();
      assert.equal(res.transactions.length, 3);
      assert.equal(res.transactions[0].incoming, false);
      assert.equal(res.transactions[0].action, SUITransaction.ACTION_TOKEN_TRANSFER);
      assert.deepEqual(res.transactions[0].amount, new Amount(0n, sui.decimals));
      assert.deepEqual(res.transactions[0].fee, new Amount(2345504n, sui.decimals));
      assert.equal(res.transactions[1].incoming, false);
      assert.equal(res.transactions[1].action, SUITransaction.ACTION_TRANSFER);
      assert.deepEqual(res.transactions[1].amount, new Amount(500000000n, sui.decimals));
      assert.deepEqual(res.transactions[1].fee, new Amount(2985880n + 62240664n, sui.decimals));
      assert.equal(res.transactions[2].incoming, true);
      assert.equal(res.transactions[2].action, SUITransaction.ACTION_TRANSFER);
      assert.deepEqual(res.transactions[2].amount, new Amount(1000000000n, sui.decimals));
      assert.deepEqual(res.transactions[2].fee, new Amount(47445880n, sui.decimals));
      assert.equal(res.hasMore, false);
      assert.equal(res.cursor, 'eyJjIjoxNTAzNDU4NjQsInQiOjE4NTg3NDA1NzIsImkiOmZhbHNlfQ');
    });

    it('should load transactions (token)', async () => {
      sinon.stub(defaultOptionsToken, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['coins'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/0x2::sui::SUI/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['coins']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`,
          baseURL: 'node',
          headers: sinon.match.any,
          params: sinon.match.any,
        }).resolves(FIXTURES['tokens'])
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`,
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(balanceOf(FIXTURES['tokens']))
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: `api/v1/address/${ADDRESS}/transactions`,
          params: {
            cursor: undefined,
            limit: 10,
          },
          baseURL: 'node',
          headers: sinon.match.any,
        }).resolves(FIXTURES['transactions']);
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();

      const res = await wallet.loadTransactions();
      assert.equal(res.transactions.length, 2);
      assert.equal(res.transactions[0].incoming, false);
      assert.equal(res.transactions[0].action, SUITransaction.ACTION_TRANSFER);
      assert.deepEqual(res.transactions[0].amount, new Amount(1000000n, usdcAtSui.decimals));
      assert.deepEqual(res.transactions[0].fee, new Amount(2345504n, sui.decimals));
      assert.equal(res.transactions[1].incoming, true);
      assert.equal(res.transactions[1].action, SUITransaction.ACTION_TRANSFER);
      assert.deepEqual(res.transactions[1].amount, new Amount(10000000n, usdcAtSui.decimals));
      assert.deepEqual(res.transactions[1].fee, new Amount(2445504n, sui.decimals));
      assert.equal(res.hasMore, false);
      assert.equal(res.cursor, 'eyJjIjoxNTAzNDU4NjQsInQiOjE4NTg3NDA1NzIsImkiOmZhbHNlfQ');
    });
  });

  describe('unalias', () => {
    let wallet;

    beforeEach(() => {
      sinon.stub(defaultOptionsCoin, 'request')
        .withArgs({
          seed: 'device',
          method: 'GET',
          url: 'api/v1/unalias',
          baseURL: 'node',
          headers: sinon.match.any,
          params: {
            alias: 'example.sui',
          },
        }).resolves(FIXTURES['unalias']);
      wallet = new Wallet({
        ...defaultOptionsCoin,
      });
    });

    it('unalias walid name', async () => {
      assert.deepEqual(await wallet.unalias('example.sui'), {
        alias: 'example.sui',
        address: '0xfe09cf0b3d77678b99250572624bf74fe3b12af915c5db95f0ed5d755612eb68',
      });
    });

    it('unalias invalid name', async () => {
      assert.deepEqual(await wallet.unalias('foobar'), undefined);
    });
  });

  describe('settings', () => {
    it('settings supported for coin', async () => {
      const wallet = new Wallet({
        ...defaultOptionsCoin,
      });

      assert.equal(wallet.isSettingsSupported, true);
    });

    it('settings not supported for token', async () => {
      const wallet = new Wallet({
        ...defaultOptionsToken,
      });

      assert.equal(wallet.isSettingsSupported, false);
    });
  });

  describe('address balance', () => {
    const SUI_TYPE = '0x2::sui::SUI';
    const EMPTY = { data: [] };
    const FEE = 4964000n; // estimate-coin: computation 1000000 + overhead 1000 * 1000 + storage 2964000
    const TOKEN_FEE = 4323624n; // estimate-token
    const CHAIN_IDENTIFIER_MAINNET = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';

    function stubNode(options, {
      suiObjects = EMPTY,
      suiAddressBalance = 0n,
      tokenObjects = EMPTY,
      tokenAddressBalance = 0n,
      estimate,
      transaction,
    }) {
      return sinon.stub(options, 'request').callsFake(async ({ url }) => {
        switch (url) {
          case `api/v1/token/${SUI_TYPE}/${ADDRESS}/objects`: return suiObjects;
          case `api/v1/token/${SUI_TYPE}/${ADDRESS}/balance`: return balanceOf(suiObjects, suiAddressBalance);
          case `api/v1/token/${usdcAtSui.address}/${ADDRESS}/objects`: return tokenObjects;
          case `api/v1/token/${usdcAtSui.address}/${ADDRESS}/balance`: return balanceOf(tokenObjects, tokenAddressBalance);
          case 'api/v1/gasPrice': return { price: '1000', epoch: '1313' };
          case 'api/v4/csfee': return FIXTURES['csfee'];
          case 'api/v1/transaction/dryRun': return estimate;
          case 'api/v1/transaction/send': return transaction;
          default: throw new Error(`Unexpected request: ${url}`);
        }
      });
    }

    function sentTransaction(stub) {
      const call = stub.getCalls().find((item) => item.args[0].url === 'api/v1/transaction/send');
      return Transaction.from(fromBase64(call.args[0].data.transaction)).getData();
    }

    // A coin reservation has version 0 and a digest that starts with the amount (u64) and the epoch (u32).
    function assertReservation(data, amount) {
      const [reservation] = data.gasData.payment;
      assert.equal(reservation.version, '0');
      const digest = new DataView(fromBase58(reservation.digest).buffer);
      assert.equal(digest.getBigUint64(0, true), amount);
      assert.equal(digest.getUint32(8, true), 1313);
      assert.equal(data.expiration.$kind, 'ValidDuring');
      assert.equal(data.expiration.ValidDuring.minEpoch, '1313');
      assert.equal(data.expiration.ValidDuring.maxEpoch, '1314');
      assert.equal(data.expiration.ValidDuring.chain, CHAIN_IDENTIFIER_MAINNET);
    }

    function withdrawals(data) {
      return data.inputs
        .filter((input) => input.$kind === 'FundsWithdrawal')
        .map((input) => ({
          amount: BigInt(input.FundsWithdrawal.reservation.MaxAmountU64),
          type: normalizeStructTag(input.FundsWithdrawal.typeArg.Balance),
        }));
    }

    // Every transfer must go to an address balance (send_funds), never as a coin object.
    function sentFunds(data) {
      assert.ok(!data.commands.some((command) => command.$kind === 'TransferObjects'));
      return data.commands
        .filter((command) => command.MoveCall?.function === 'send_funds')
        .map(({ MoveCall }) => {
          assert.equal(MoveCall.module, 'coin');
          const recipient = data.inputs[MoveCall.arguments[1].Input];
          return {
            type: normalizeStructTag(MoveCall.typeArguments[0]),
            address: `0x${toHex(fromBase64(recipient.Pure.bytes))}`,
          };
        });
    }

    async function openWallet(options) {
      const wallet = new Wallet({ ...options });
      await wallet.open(PUBLIC_KEY);
      await wallet.load();
      return wallet;
    }

    it('should load balance with address balance (coin)', async () => {
      stubNode(defaultOptionsCoin, { suiObjects: FIXTURES['coins'], suiAddressBalance: 1_000000000n });
      const storage = sinon.mock(defaultOptionsCoin.storage);
      storage.expects('set').once().withArgs('balance', '5936421995');
      storage.expects('save').once();
      const wallet = await openWallet(defaultOptionsCoin);
      assert.equal(wallet.balance.value, 5936421995n);
      storage.verify();
    });

    it('should load balance with address balance only (coin)', async () => {
      stubNode(defaultOptionsCoin, { suiAddressBalance: 73_500000000n });
      const wallet = await openWallet(defaultOptionsCoin);
      assert.equal(wallet.balance.value, 73_500000000n);
    });

    it('should load balance with address balance (token)', async () => {
      stubNode(defaultOptionsToken, { tokenObjects: FIXTURES['tokens'], tokenAddressBalance: 50_000000n });
      const wallet = await openWallet(defaultOptionsToken);
      assert.equal(wallet.balance.value, 750_000000n);
    });

    it('should estimate max amount with address balance only (coin)', async () => {
      stubNode(defaultOptionsCoin, { suiAddressBalance: 1_000000000n, estimate: FIXTURES['estimate-coin'] });
      const wallet = await openWallet(defaultOptionsCoin);
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS, price: SUI_PRICE });
      const maxTotal = 1_000000000n - FEE;
      const csFee = await wallet.calculateCsFeeForMaxAmount({ value: maxTotal, price: SUI_PRICE });
      assert.equal(maxAmount.value, maxTotal - csFee);
    });

    it('should estimate max amount with coin objects and address balance (coin)', async () => {
      stubNode(defaultOptionsCoin, {
        suiObjects: FIXTURES['coins'],
        suiAddressBalance: 1000n,
        estimate: FIXTURES['estimate-coin'],
      });
      const wallet = await openWallet(defaultOptionsCoin);
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS, price: SUI_PRICE });
      // even a small address balance adds to the gas coin
      const maxTotal = 4936421995n + 1000n - FEE;
      const csFee = await wallet.calculateCsFeeForMaxAmount({ value: maxTotal, price: SUI_PRICE });
      assert.equal(maxAmount.value, maxTotal - csFee);
    });

    it('should estimate max amount with address balance (token)', async () => {
      stubNode(defaultOptionsToken, { tokenObjects: FIXTURES['tokens'], tokenAddressBalance: 50_000000n });
      const wallet = await openWallet(defaultOptionsToken);
      const maxAmount = await wallet.estimateMaxAmount({ address: SECOND_ADDRESS });
      assert.equal(maxAmount.value, 750_000000n);
    });

    it('should create transaction from address balance only (coin)', async () => {
      const stub = stubNode(defaultOptionsCoin, {
        suiAddressBalance: 2_000000000n,
        estimate: FIXTURES['estimate-coin'],
        transaction: FIXTURES['transaction-coin'],
      });
      const wallet = await openWallet(defaultOptionsCoin);
      const id = await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(1_000000000n, wallet.crypto.decimals),
        price: SUI_PRICE,
      }, SEED);
      assert.equal(id, FIXTURES['transaction-coin'].digest);
      const data = sentTransaction(stub);
      assert.equal(data.gasData.payment.length, 1);
      assertReservation(data, 2_000000000n);
      assert.equal(data.gasData.budget, FEE.toString());
      assert.deepEqual(withdrawals(data), []);
      assert.equal(data.commands[0].SplitCoins.coin.$kind, 'GasCoin');
      assert.deepEqual(sentFunds(data), [
        { type: normalizeStructTag(SUI_TYPE), address: SECOND_ADDRESS },
        { type: normalizeStructTag(SUI_TYPE), address: FIXTURES['csfee'].address },
      ]);
    });

    it('should create transaction from coin objects and address balance (coin)', async () => {
      const stub = stubNode(defaultOptionsCoin, {
        suiObjects: FIXTURES['coins'],
        suiAddressBalance: 2_000000000n,
        estimate: FIXTURES['estimate-coin'],
        transaction: FIXTURES['transaction-coin'],
      });
      const wallet = await openWallet(defaultOptionsCoin);
      await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(5_000000000n, wallet.crypto.decimals),
        price: SUI_PRICE,
      }, SEED);
      const data = sentTransaction(stub);
      // the reservation and the coin objects make one gas coin
      assert.equal(data.gasData.payment.length, 4);
      assertReservation(data, 2_000000000n);
      assert.deepEqual(withdrawals(data), []);
      assert.equal(sentFunds(data).length, 2);
    });

    it('should create transaction from coin objects only (coin)', async () => {
      const stub = stubNode(defaultOptionsCoin, {
        suiObjects: FIXTURES['coins'],
        estimate: FIXTURES['estimate-coin'],
        transaction: FIXTURES['transaction-coin'],
      });
      const wallet = await openWallet(defaultOptionsCoin);
      await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(1_000000000n, wallet.crypto.decimals),
        price: SUI_PRICE,
      }, SEED);
      const data = sentTransaction(stub);
      assert.deepEqual(
        data.gasData.payment.map((item) => item.objectId).toSorted(),
        FIXTURES['coins'].data.map((item) => item.coinObjectId).toSorted()
      );
      assert.notEqual(data.expiration?.$kind, 'ValidDuring');
      assert.equal(sentFunds(data)[0].address, SECOND_ADDRESS);
    });

    it('should create transaction with address balances (token)', async () => {
      const stub = stubNode(defaultOptionsToken, {
        suiAddressBalance: 1_000000000n,
        tokenObjects: FIXTURES['tokens'],
        tokenAddressBalance: 50_000000n,
        estimate: FIXTURES['estimate-token'],
        transaction: FIXTURES['transaction-token'],
      });
      const wallet = await openWallet(defaultOptionsToken);
      const id = await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(720_000000n, wallet.crypto.decimals),
      }, SEED);
      assert.equal(id, FIXTURES['transaction-token'].digest);
      assert.equal(wallet.balance.value, 30_000000n);
      const data = sentTransaction(stub);
      // no SUI coin objects: the reservation alone pays the gas
      assert.equal(data.gasData.payment.length, 1);
      assertReservation(data, 1_000000000n);
      assert.deepEqual(withdrawals(data), [{ amount: 20_000000n, type: normalizeStructTag(usdcAtSui.address) }]);
      assert.deepEqual(sentFunds(data), [{ type: normalizeStructTag(usdcAtSui.address), address: SECOND_ADDRESS }]);
    });

    it('should create transaction from token address balance only (token)', async () => {
      const stub = stubNode(defaultOptionsToken, {
        suiObjects: FIXTURES['coins'],
        tokenAddressBalance: 50_000000n,
        estimate: FIXTURES['estimate-token'],
        transaction: FIXTURES['transaction-token'],
      });
      const wallet = await openWallet(defaultOptionsToken);
      await wallet.createTransaction({
        address: SECOND_ADDRESS,
        amount: new Amount(10_000000n, wallet.crypto.decimals),
      }, SEED);
      const data = sentTransaction(stub);
      // the withdrawn coin holds exactly the amount and goes to the recipient whole
      assert.deepEqual(withdrawals(data), [{ amount: 10_000000n, type: normalizeStructTag(usdcAtSui.address) }]);
      assert.ok(!data.commands.some((command) => command.$kind === 'SplitCoins'));
      assert.deepEqual(sentFunds(data), [{ type: normalizeStructTag(usdcAtSui.address), address: SECOND_ADDRESS }]);
    });

    it('should pay token fee from coin objects and address balance together', async () => {
      stubNode(defaultOptionsToken, {
        suiObjects: { data: [{ ...FIXTURES['coins'].data[0], balance: (TOKEN_FEE / 2n).toString() }] },
        suiAddressBalance: TOKEN_FEE / 2n + 1n,
        tokenObjects: FIXTURES['tokens'],
        estimate: FIXTURES['estimate-token'],
      });
      const wallet = await openWallet(defaultOptionsToken);
      assert.ok(await wallet.validateAmount({
        address: SECOND_ADDRESS,
        amount: new Amount(123n, wallet.crypto.decimals),
      }));
    });

    it('should throw insufficient coin when SUI is below token fee', async () => {
      stubNode(defaultOptionsToken, {
        suiAddressBalance: TOKEN_FEE - 1n,
        tokenObjects: FIXTURES['tokens'],
        estimate: FIXTURES['estimate-token'],
      });
      const wallet = await openWallet(defaultOptionsToken);
      await assert.rejects(async () => {
        await wallet.validateAmount({
          address: SECOND_ADDRESS,
          amount: new Amount(123n, wallet.crypto.decimals),
        });
      }, {
        name: 'InsufficientCoinForTransactionFeeError',
        amount: new Amount(TOKEN_FEE, wallet.platform.decimals),
      });
    });
  });
});
