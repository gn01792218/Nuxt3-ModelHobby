export declare interface ModelFinishInfo {
  id: number;
  title: string;
  finished_date: Date;
  description: string;
  process_imgs: string[];
  gallery: string[];
  purchaseInfoId?: number | null; //對應的購買紀錄（一對一、可不填）；只有站長版模型資料會帶
}
export declare interface CreateFinishInfoRequest {
  title: string;
  finished_date: Date | null;
  description: string;
  process_imgs: string[];
  gallery: string[];
  purchaseInfoId?: number | null;
}
export declare interface UpdateFinishInfoRequest {
  id:number
  title: string;
  finished_date: Date;
  description: string;
  process_imgs: string[];
  gallery: string[];
  purchaseInfoId?: number | null;
}
