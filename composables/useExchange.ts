import { Currency } from "~/types/model";

export default () => {
  const RMBToTEDExchange = 4.5
  // 匯率沒填、清空的數字欄位（''）或不是正數時一律用預設匯率
  function toTWD(currence:Currency, price:number, ammount:number, exchangeRate?:number|string|null){
    switch(currence){
        case Currency.RMB: {
            const rate = exchangeRate === null || exchangeRate === undefined || exchangeRate === '' ? NaN : Number(exchangeRate)
            return price*(rate > 0 ? rate : RMBToTEDExchange)*ammount
        }
        case Currency.TW:
            return price*ammount
    }
  }

  return {
    //data
    //methods
    toTWD,
  };
};